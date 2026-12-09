-- Crew Link: shared missions and each member's response.
-- Paste into Supabase > SQL Editor and run once, after 02-unique-names.sql.

create table public.missions (
  id uuid primary key default gen_random_uuid(),
  crew_id uuid not null references public.crews on delete cascade default public.my_crew(),
  created_by uuid not null references auth.users on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 1 and 60),
  description text not null check (char_length(description) between 1 and 300),
  starts_at timestamptz not null,
  location text not null check (char_length(location) between 1 and 120),
  -- Map pin as longitude/latitude; empty when the mission has only a place name.
  waypoint_lng double precision,
  waypoint_lat double precision,
  stars int not null default 3 check (stars between 1 and 6),
  type text not null default 'MAIN MISSION' check (type in ('MAIN MISSION', 'SIDE MISSION')),
  state text not null default 'active' check (state in ('active', 'passed', 'failed')),
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.mission_responses (
  mission_id uuid not null references public.missions on delete cascade,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  status text not null check (status in ('accepted', 'delayed', 'declined')),
  updated_at timestamptz not null default now(),
  primary key (mission_id, user_id)
);

alter table public.missions enable row level security;
alter table public.mission_responses enable row level security;

-- Anyone in the crew sees, creates and finishes the crew's missions.
create policy "read crew missions" on public.missions
  for select using (crew_id = public.my_crew());
create policy "create crew missions" on public.missions
  for insert with check (crew_id = public.my_crew() and created_by = auth.uid());
create policy "finish crew missions" on public.missions
  for update using (crew_id = public.my_crew()) with check (crew_id = public.my_crew());

-- Everyone sees the crew's responses; each member writes only their own.
create policy "read crew responses" on public.mission_responses
  for select using (
    exists (select 1 from public.missions m where m.id = mission_id and m.crew_id = public.my_crew())
  );
create policy "write own response" on public.mission_responses
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.missions m where m.id = mission_id and m.crew_id = public.my_crew())
  );
create policy "change own response" on public.mission_responses
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Phones get told when a mission or response changes, so "players ready" updates live.
alter publication supabase_realtime add table public.missions, public.mission_responses;
