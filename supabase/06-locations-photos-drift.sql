-- Crew Link: shared crew locations, crew photos and relationship drift.
-- Paste into Supabase > SQL Editor and run once, after 05-relationships-favors.sql.

-- 1. Locations: each member's last position, only while they share it.
-- Rows are deleted when sharing stops; the app ignores positions older than 15 minutes.
create table public.member_locations (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  crew_id uuid not null default public.my_crew() references public.crews on delete cascade,
  lng double precision not null check (lng between -180 and 180),
  lat double precision not null check (lat between -90 and 90),
  accuracy real,
  updated_at timestamptz not null default now()
);
alter table public.member_locations enable row level security;
create policy "read crew locations" on public.member_locations
  for select using (crew_id = public.my_crew());
create policy "share own location" on public.member_locations
  for insert with check (user_id = auth.uid() and crew_id = public.my_crew());
create policy "move own location" on public.member_locations
  for update using (user_id = auth.uid()) with check (crew_id = public.my_crew());
create policy "stop sharing" on public.member_locations
  for delete using (user_id = auth.uid());
alter publication supabase_realtime add table public.member_locations;

-- 2. Photos: crew-photos/<crew id>/<user id>.jpg, private, seen only by the crew.
-- profiles.photo_at says a photo exists and changes the link when it's replaced.
alter table public.profiles add column photo_at timestamptz;

insert into storage.buckets (id, name, public) values ('crew-photos', 'crew-photos', false)
  on conflict (id) do nothing;
create policy "crew sees crew photos" on storage.objects
  for select using (
    bucket_id = 'crew-photos' and (storage.foldername(name))[1] = public.my_crew()::text
  );
create policy "upload own photo" on storage.objects
  for insert with check (
    bucket_id = 'crew-photos'
    and (storage.foldername(name))[1] = public.my_crew()::text
    and storage.filename(name) = auth.uid()::text || '.jpg'
  );
create policy "replace own photo" on storage.objects
  for update using (
    bucket_id = 'crew-photos'
    and (storage.foldername(name))[1] = public.my_crew()::text
    and storage.filename(name) = auth.uid()::text || '.jpg'
  );
create policy "remove own photo" on storage.objects
  for delete using (
    bucket_id = 'crew-photos'
    and (storage.foldername(name))[1] = public.my_crew()::text
    and storage.filename(name) = auth.uid()::text || '.jpg'
  );

-- Profiles have no update policy; this is the only change a member makes to theirs.
create function public.set_photo(p_has_photo boolean) returns void
language sql security definer set search_path = '' as $$
  update public.profiles set photo_at = case when p_has_photo then now() end where id = auth.uid()
$$;
revoke execute on function public.set_photo(boolean) from public, anon;
grant execute on function public.set_photo(boolean) to authenticated;

-- 3. Drift: after 14 days with no passed mission together, a pair loses 1 point
-- a week, never below 40 from drift. One row per pair per week.
alter table public.relationship_events drop constraint relationship_events_reason_check;
alter table public.relationship_events
  add constraint relationship_events_reason_check
  check (reason in ('mission', 'no_show', 'favor', 'drift'));
alter table public.relationship_events add column period date;
create unique index relationship_drift_weekly
  on public.relationship_events (user_a, user_b, period) where reason = 'drift';

-- Settles closed confirmation windows and applies this week's drift. The app
-- calls it when it opens, so no scheduled job is needed.
-- ponytail: a week nobody opens the app is skipped, so drift is gentler than the
-- rule; move this to pg_cron if that matters.
create or replace function public.settle_due() returns void
language plpgsql security definer set search_path = '' as $$
declare
  due uuid;
  pair record;
  together timestamptz;
  score int;
begin
  for due in
    select m.id from public.missions m join public.mission_reports r on r.mission_id = m.id
    where m.crew_id = public.my_crew() and m.state = 'confirming' and r.closes_at <= now()
  loop
    perform public.settle_mission(due);
  end loop;

  for pair in
    select a.id as one, b.id as two, a.crew_id, greatest(a.created_at, b.created_at) as met
    from public.profiles a join public.profiles b on b.crew_id = a.crew_id and a.id < b.id
    where a.crew_id = public.my_crew()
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
    values (pair.crew_id, pair.one, pair.two, -1, 'drift', date_trunc('week', now())::date)
    on conflict do nothing;
  end loop;
end
$$;
