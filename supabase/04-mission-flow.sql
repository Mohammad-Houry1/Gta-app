-- Crew Link: mission check-ins, crew confirmation and XP (docs/game-rules.md).
-- Paste into Supabase > SQL Editor and run once, after 03-missions.sql.
-- Missions now pass or fail only through these functions, never by one tap.

alter table public.missions drop constraint missions_state_check;
alter table public.missions
  add constraint missions_state_check
  check (state in ('active', 'confirming', 'passed', 'failed', 'cancelled'));
-- XP each participant earned when the mission passed; also what the crew earned.
alter table public.missions add column xp int;

-- Phones can no longer change a mission's state directly.
drop policy "finish crew missions" on public.missions;

create table public.mission_checkins (
  mission_id uuid not null references public.missions on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  checked_in_at timestamptz not null default now(),
  primary key (mission_id, user_id)
);

create table public.mission_reports (
  mission_id uuid primary key references public.missions on delete cascade,
  reported_by uuid not null references auth.users on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  closes_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table public.mission_votes (
  mission_id uuid not null references public.missions on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  vote text not null check (vote in ('confirm', 'dispute')),
  -- A confirm may carry a corrected end time; the mission uses the median.
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (mission_id, user_id)
);

-- Ledger: one row per XP award, never twice for the same mission and reason.
create table public.xp_events (
  id bigint generated always as identity primary key,
  crew_id uuid not null references public.crews on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  mission_id uuid references public.missions on delete cascade,
  amount int not null,
  reason text not null check (reason in ('mission', 'on_time')),
  created_at timestamptz not null default now(),
  unique (mission_id, user_id, reason)
);

alter table public.mission_checkins enable row level security;
alter table public.mission_reports enable row level security;
alter table public.mission_votes enable row level security;
alter table public.xp_events enable row level security;

-- Read-only for the crew; all writes go through the functions below.
create function public.is_crew_mission(p_mission uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.missions where id = p_mission and crew_id = public.my_crew())
$$;
create policy "read crew checkins" on public.mission_checkins
  for select using (public.is_crew_mission(mission_id));
create policy "read crew reports" on public.mission_reports
  for select using (public.is_crew_mission(mission_id));
create policy "read crew votes" on public.mission_votes
  for select using (public.is_crew_mission(mission_id));
create policy "read crew xp" on public.xp_events
  for select using (crew_id = public.my_crew());

-- Decides a confirming mission: passed (and XP given), failed, or still open.
create function public.settle_mission(p_mission uuid) returns text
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

  update public.missions set state = 'passed', xp = earned, finished_at = now() where id = p_mission;
  return 'passed';
end
$$;

-- "I'm here": from 30 minutes before the start.
create function public.check_in(p_mission uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.missions;
begin
  select * into m from public.missions where id = p_mission and crew_id = public.my_crew();
  if not found or m.state <> 'active' then raise exception 'MISSION_NOT_ACTIVE'; end if;
  if now() < m.starts_at - interval '30 minutes' then raise exception 'TOO_EARLY'; end if;
  insert into public.mission_checkins (mission_id, user_id) values (p_mission, auth.uid())
  on conflict do nothing;
end
$$;

-- A participant ends the mission; the others then have 24 hours to vote.
create function public.end_mission(p_mission uuid, p_ended_at timestamptz default now())
returns text
language plpgsql security definer set search_path = '' as $$
declare
  m public.missions;
  first_checkin timestamptz;
begin
  select * into m from public.missions where id = p_mission and crew_id = public.my_crew() for update;
  if not found or m.state <> 'active' then raise exception 'MISSION_NOT_ACTIVE'; end if;
  if not exists (select 1 from public.mission_checkins where mission_id = p_mission and user_id = auth.uid()) then
    raise exception 'NOT_CHECKED_IN';
  end if;
  if (select count(*) from public.mission_checkins where mission_id = p_mission) < 2 then
    raise exception 'NEED_TWO';
  end if;
  select min(checked_in_at) into first_checkin from public.mission_checkins where mission_id = p_mission;
  insert into public.mission_reports (mission_id, reported_by, started_at, ended_at, closes_at)
  values (
    p_mission, auth.uid(), first_checkin,
    greatest(first_checkin, least(coalesce(p_ended_at, now()), now())),
    now() + interval '24 hours'
  );
  insert into public.mission_votes (mission_id, user_id, vote) values (p_mission, auth.uid(), 'confirm');
  update public.missions set state = 'confirming' where id = p_mission;
  return public.settle_mission(p_mission);
end
$$;

-- Confirm or dispute, optionally with a corrected end time.
create function public.vote_mission(p_mission uuid, p_vote text, p_ended_at timestamptz default null)
returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_crew_mission(p_mission)
    or (select state from public.missions where id = p_mission) <> 'confirming' then
    raise exception 'NOT_CONFIRMING';
  end if;
  if not exists (select 1 from public.mission_checkins where mission_id = p_mission and user_id = auth.uid()) then
    raise exception 'NOT_A_PARTICIPANT';
  end if;
  insert into public.mission_votes (mission_id, user_id, vote, ended_at)
  values (p_mission, auth.uid(), p_vote, case when p_vote = 'confirm' and p_ended_at is not null then least(p_ended_at, now()) end)
  on conflict (mission_id, user_id) do update set vote = excluded.vote, ended_at = excluded.ended_at;
  return public.settle_mission(p_mission);
end
$$;

-- The creator or the crew admin calls a mission off before it's reported.
create function public.cancel_mission(p_mission uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.missions set state = 'cancelled', finished_at = now()
  where id = p_mission and crew_id = public.my_crew() and state = 'active'
    and (
      created_by = auth.uid()
      or (select is_admin from public.profiles where id = auth.uid())
    );
  if not found then raise exception 'CANNOT_CANCEL'; end if;
end
$$;

-- Settles the crew's missions whose 24-hour window has closed. The app calls this
-- when it loads, so no scheduled job is needed.
create function public.settle_due() returns void
language plpgsql security definer set search_path = '' as $$
declare due uuid;
begin
  for due in
    select m.id from public.missions m join public.mission_reports r on r.mission_id = m.id
    where m.crew_id = public.my_crew() and m.state = 'confirming' and r.closes_at <= now()
  loop
    perform public.settle_mission(due);
  end loop;
end
$$;

revoke execute on function public.settle_mission(uuid) from public, anon, authenticated;
revoke execute on function public.check_in(uuid) from public, anon;
revoke execute on function public.end_mission(uuid, timestamptz) from public, anon;
revoke execute on function public.vote_mission(uuid, text, timestamptz) from public, anon;
revoke execute on function public.cancel_mission(uuid) from public, anon;
revoke execute on function public.settle_due() from public, anon;
grant execute on function public.check_in(uuid) to authenticated;
grant execute on function public.end_mission(uuid, timestamptz) to authenticated;
grant execute on function public.vote_mission(uuid, text, timestamptz) to authenticated;
grant execute on function public.cancel_mission(uuid) to authenticated;
grant execute on function public.settle_due() to authenticated;

alter publication supabase_realtime
  add table public.mission_checkins, public.mission_reports, public.mission_votes, public.xp_events;
