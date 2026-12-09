-- Crew Link: relationship points and favors (docs/game-rules.md, section 5).
-- Paste into Supabase > SQL Editor and run once, after 04-mission-flow.sql.
-- Like XP, relationship points are only ever given by these functions.

-- Ledger: one row per change for a pair. user_a is always the smaller id, so
-- Karim–Sarah and Sarah–Karim are the same pair. Score = 50 + sum, kept in 0..100.
create table public.relationship_events (
  id bigint generated always as identity primary key,
  crew_id uuid not null references public.crews on delete cascade,
  user_a uuid not null references auth.users on delete cascade,
  user_b uuid not null references auth.users on delete cascade,
  amount int not null,
  reason text not null check (reason in ('mission', 'no_show', 'favor')),
  mission_id uuid references public.missions on delete cascade,
  favor_id uuid,
  created_at timestamptz not null default now(),
  check (user_a < user_b)
);
-- Never twice for the same pair, reason and mission or favor.
create unique index relationship_events_once
  on public.relationship_events (user_a, user_b, reason, coalesce(mission_id, favor_id));

create table public.favors (
  id uuid primary key default gen_random_uuid(),
  crew_id uuid not null default public.my_crew() references public.crews on delete cascade,
  -- The one doing the favor, and the friend it's for.
  created_by uuid not null default auth.uid() references auth.users on delete cascade,
  for_user uuid not null references auth.users on delete cascade,
  title text not null check (length(title) between 1 and 80),
  details text not null default '' check (length(details) <= 300),
  state text not null default 'open' check (state in ('open', 'done', 'confirmed', 'cancelled')),
  created_at timestamptz not null default now(),
  done_at timestamptz,
  confirmed_at timestamptz,
  check (created_by <> for_user)
);
alter table public.relationship_events
  add foreign key (favor_id) references public.favors on delete cascade;

alter table public.relationship_events enable row level security;
alter table public.favors enable row level security;

create policy "read crew relationships" on public.relationship_events
  for select using (crew_id = public.my_crew());
create policy "read crew favors" on public.favors
  for select using (crew_id = public.my_crew());
-- You offer a favor to someone else in your crew; changes go through the functions.
create policy "offer favors" on public.favors
  for insert with check (
    crew_id = public.my_crew()
    and created_by = auth.uid()
    and exists (select 1 from public.profiles where id = for_user and crew_id = public.my_crew())
  );

-- Adds points for a pair, keeping gains to +10 per pair per day.
create function public.award_pair(
  p_crew uuid, p_one uuid, p_two uuid, p_amount int, p_reason text,
  p_mission uuid default null, p_favor uuid default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  lo uuid := least(p_one, p_two);
  hi uuid := greatest(p_one, p_two);
  today int;
  amount int := p_amount;
begin
  if lo = hi or amount = 0 then return; end if;
  if amount > 0 then
    select coalesce(sum(e.amount), 0) into today
      from public.relationship_events e
      where e.user_a = lo and e.user_b = hi and e.amount > 0
        and e.created_at >= date_trunc('day', now());
    amount := least(amount, 10 - today);
    if amount <= 0 then return; end if;
  end if;
  insert into public.relationship_events (crew_id, user_a, user_b, amount, reason, mission_id, favor_id)
  values (p_crew, lo, hi, amount, p_reason, p_mission, p_favor)
  on conflict do nothing;
end
$$;

-- Same as in 04, plus relationship points when a mission passes:
-- every pair who were there gets +3 (main) or +2 (side), +1 per full hour up to +3;
-- anyone who accepted and didn't show loses 2 with each person who did.
create or replace function public.settle_mission(p_mission uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  m public.missions;
  r public.mission_reports;
  n int;
  confirms int;
  disputes int;
  open_votes int;
  passes boolean;
  fails boolean;
  end_time timestamptz;
  minutes int;
  earned int;
  pair record;
begin
  select * into m from public.missions where id = p_mission for update;
  if m.state <> 'confirming' then return m.state; end if;
  select * into r from public.mission_reports where mission_id = p_mission;
  select count(*) into n from public.mission_checkins where mission_id = p_mission;
  select count(*) filter (where vote = 'confirm'), count(*) filter (where vote = 'dispute')
    into confirms, disputes
    from public.mission_votes where mission_id = p_mission;
  open_votes := n - confirms - disputes;

  -- 2 people: both confirm. 3+: more than half confirm and fewer than half dispute.
  if n = 2 then
    passes := confirms = 2;
    fails := disputes > 0;
  else
    passes := confirms * 2 > n and disputes * 2 < n;
    fails := disputes * 2 >= n or (confirms + open_votes) * 2 <= n;
  end if;
  if not passes and not fails and now() < r.closes_at then return 'confirming'; end if;

  if not passes then
    update public.missions set state = 'failed', finished_at = now() where id = p_mission;
    return 'failed';
  end if;

  -- Time together: report start to the median confirmed end, capped at 8 hours.
  select percentile_disc(0.5) within group (order by coalesce(v.ended_at, r.ended_at))
    into end_time
    from public.mission_votes v
    where v.mission_id = p_mission and v.vote = 'confirm';
  minutes := least(480, greatest(0, extract(epoch from end_time - r.started_at)::int / 60));

  -- (base + minutes) x stars bonus x group bonus.
  earned := round(
    ((case when m.type = 'MAIN MISSION' then 100 else 50 end) + minutes)
    * (1 + 0.1 * (m.stars - 1))
    * (1 + 0.1 * (n - 2))
  );

  insert into public.xp_events (crew_id, user_id, mission_id, amount, reason)
  select m.crew_id, c.user_id, p_mission, earned, 'mission'
    from public.mission_checkins c where c.mission_id = p_mission
  on conflict do nothing;
  -- +25 for checking in no more than 10 minutes after the start.
  insert into public.xp_events (crew_id, user_id, mission_id, amount, reason)
  select m.crew_id, c.user_id, p_mission, 25, 'on_time'
    from public.mission_checkins c
    where c.mission_id = p_mission and c.checked_in_at <= m.starts_at + interval '10 minutes'
  on conflict do nothing;

  for pair in
    select a.user_id as one, b.user_id as two
    from public.mission_checkins a
    join public.mission_checkins b on b.mission_id = a.mission_id and a.user_id < b.user_id
    where a.mission_id = p_mission
  loop
    perform public.award_pair(
      m.crew_id, pair.one, pair.two,
      (case when m.type = 'MAIN MISSION' then 3 else 2 end) + least(3, minutes / 60),
      'mission', p_mission
    );
  end loop;

  for pair in
    select s.user_id as one, c.user_id as two
    from public.mission_responses s
    join public.mission_checkins c on c.mission_id = s.mission_id
    where s.mission_id = p_mission and s.status = 'accepted'
      and not exists (
        select 1 from public.mission_checkins x
        where x.mission_id = p_mission and x.user_id = s.user_id
      )
  loop
    perform public.award_pair(m.crew_id, pair.one, pair.two, -2, 'no_show', p_mission);
  end loop;

  update public.missions set state = 'passed', xp = earned, finished_at = now() where id = p_mission;
  return 'passed';
end
$$;

-- The one doing the favor marks it done; the friend it's for then confirms it.
create function public.complete_favor(p_favor uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.favors set state = 'done', done_at = now()
  where id = p_favor and created_by = auth.uid() and state = 'open';
  if not found then raise exception 'CANNOT_COMPLETE'; end if;
end
$$;

-- Only the friend it was for can confirm: +5 for the pair.
create function public.confirm_favor(p_favor uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare f public.favors;
begin
  update public.favors set state = 'confirmed', confirmed_at = now()
  where id = p_favor and for_user = auth.uid() and state = 'done'
  returning * into f;
  if not found then raise exception 'CANNOT_CONFIRM'; end if;
  perform public.award_pair(f.crew_id, f.created_by, f.for_user, 5, 'favor', null, f.id);
end
$$;

-- The one doing it can drop it while it's still open.
create function public.cancel_favor(p_favor uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.favors set state = 'cancelled'
  where id = p_favor and created_by = auth.uid() and state = 'open';
  if not found then raise exception 'CANNOT_CANCEL'; end if;
end
$$;

revoke execute on function public.award_pair(uuid, uuid, uuid, int, text, uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.complete_favor(uuid) from public, anon;
revoke execute on function public.confirm_favor(uuid) from public, anon;
revoke execute on function public.cancel_favor(uuid) from public, anon;
grant execute on function public.complete_favor(uuid) to authenticated;
grant execute on function public.confirm_favor(uuid) to authenticated;
grant execute on function public.cancel_favor(uuid) to authenticated;

alter publication supabase_realtime add table public.relationship_events, public.favors;

-- ponytail: drift (−1 a week after 14 days apart, floor 40) isn't applied yet;
-- add it to settle_due() once the crew has used this for a few weeks.
