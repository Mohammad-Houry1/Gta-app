-- Crew Link: an hourly job for confirmation windows and drift, and check-in
-- that the server confirms from your shared location.
-- Paste into Supabase > SQL Editor and run once, after 07-radio-admin.sql.

-- 1. Drift for one crew (06 did this inside settle_due for your crew only).
create function public.apply_drift(p_crew uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  pair record;
  together timestamptz;
  score int;
begin
  for pair in
    select a.id as one, b.id as two, greatest(a.created_at, b.created_at) as met
    from public.profiles a join public.profiles b on b.crew_id = a.crew_id and a.id < b.id
    where a.crew_id = p_crew
  loop
    select max(m.finished_at) into together
      from public.missions m
      where m.state = 'passed'
        and exists (select 1 from public.mission_checkins c where c.mission_id = m.id and c.user_id = pair.one)
        and exists (select 1 from public.mission_checkins c where c.mission_id = m.id and c.user_id = pair.two);
    if coalesce(together, pair.met) > now() - interval '14 days' then continue; end if;
    select 50 + coalesce(sum(amount), 0) into score
      from public.relationship_events where user_a = pair.one and user_b = pair.two;
    if score <= 40 then continue; end if;
    insert into public.relationship_events (crew_id, user_a, user_b, amount, reason, period)
    values (p_crew, pair.one, pair.two, -1, 'drift', date_trunc('week', now())::date)
    on conflict do nothing;
  end loop;
end
$$;

-- Opening the app still settles your crew straight away.
create or replace function public.settle_due() returns void
language plpgsql security definer set search_path = '' as $$
declare due uuid;
begin
  for due in
    select m.id from public.missions m join public.mission_reports r on r.mission_id = m.id
    where m.crew_id = public.my_crew() and m.state = 'confirming' and r.closes_at <= now()
  loop
    perform public.settle_mission(due);
  end loop;
  perform public.apply_drift(public.my_crew());
end
$$;

-- Every crew, for the scheduled job: closed windows settle and drift applies
-- even in a week nobody opens the app.
create function public.settle_all() returns void
language plpgsql security definer set search_path = '' as $$
declare
  due uuid;
  crew uuid;
begin
  for due in
    select m.id from public.missions m join public.mission_reports r on r.mission_id = m.id
    where m.state = 'confirming' and r.closes_at <= now()
  loop
    perform public.settle_mission(due);
  end loop;
  for crew in select id from public.crews loop
    perform public.apply_drift(crew);
  end loop;
end
$$;

revoke execute on function public.apply_drift(uuid) from public, anon, authenticated;
revoke execute on function public.settle_all() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('crew-link-hourly', '0 * * * *', 'select public.settle_all()');

-- 2. Check-in by location: the server checks your shared position (from the last
-- 5 minutes) is within 150 m of the mission pin. Manual "I'm here" still works.
-- ponytail: the position still comes from your phone; only a native app with
-- device attestation could prove it.
create function public.check_in_nearby(p_mission uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  m public.missions;
  here public.member_locations;
  metres double precision;
begin
  select * into m from public.missions where id = p_mission and crew_id = public.my_crew();
  if not found or m.state <> 'active' then raise exception 'MISSION_NOT_ACTIVE'; end if;
  if m.waypoint_lng is null then raise exception 'NO_PIN'; end if;
  if now() < m.starts_at - interval '30 minutes' then raise exception 'TOO_EARLY'; end if;
  select * into here from public.member_locations
    where user_id = auth.uid() and updated_at > now() - interval '5 minutes';
  if not found then raise exception 'NO_LOCATION'; end if;
  metres := 2 * 6371000 * asin(sqrt(
    sin(radians(m.waypoint_lat - here.lat) / 2) ^ 2
    + cos(radians(here.lat)) * cos(radians(m.waypoint_lat))
      * sin(radians(m.waypoint_lng - here.lng) / 2) ^ 2
  ));
  if metres > 150 then raise exception 'NOT_NEARBY'; end if;
  insert into public.mission_checkins (mission_id, user_id) values (p_mission, auth.uid())
  on conflict do nothing;
end
$$;
revoke execute on function public.check_in_nearby(uuid) from public, anon;
grant execute on function public.check_in_nearby(uuid) to authenticated;
