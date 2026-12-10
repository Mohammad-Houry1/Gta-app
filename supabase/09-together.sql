-- Crew Link: distance travelled together and heat zones from shared locations.
-- Paste into Supabase > SQL Editor and run once, after 08-schedule-nearby.sql.

-- Distance in metres between two points (haversine).
create function public.metres_between(lng1 float8, lat1 float8, lng2 float8, lat2 float8)
returns float8 language sql immutable set search_path = '' as $$
  select 2 * 6371000 * asin(sqrt(
    sin(radians(lat2 - lat1) / 2) ^ 2
    + cos(radians(lat1)) * cos(radians(lat2)) * sin(radians(lng2 - lng1) / 2) ^ 2))
$$;

-- One row each time a member's shared position updates while another crew
-- member sharing theirs is within 150 m: where, how far they moved and how long
-- since their last update. Heat zones and DISTANCE TOGETHER add these up.
-- ponytail: about one row a minute per member while together; prune old rows
-- (or roll them up per month) if the table grows large.
create table public.together_moves (
  id bigint generated always as identity primary key,
  crew_id uuid not null references public.crews on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  lng double precision not null,
  lat double precision not null,
  metres real not null,
  seconds int not null,
  at timestamptz not null default now()
);
create index together_moves_crew_at on public.together_moves (crew_id, at);
alter table public.together_moves enable row level security;
create policy "read crew moves" on public.together_moves
  for select using (crew_id = public.my_crew());
-- No insert policy: only the trigger below writes rows.

create function public.log_together_move() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  gap int := extract(epoch from new.updated_at - old.updated_at);
  moved float8;
begin
  -- Nothing counts across a pause in sharing (over 5 minutes) or a stale clock.
  if gap <= 0 or gap > 300 then return new; end if;
  moved := public.metres_between(old.lng, old.lat, new.lng, new.lat);
  -- Faster than 70 m/s (about 250 km/h) is a GPS jump, not travel.
  if moved > gap * 70 then moved := 0; end if;
  if not exists (
    select 1 from public.member_locations o
    where o.crew_id = new.crew_id
      and o.user_id <> new.user_id
      and o.updated_at > now() - interval '5 minutes'
      and public.metres_between(o.lng, o.lat, new.lng, new.lat) <= 150
  ) then
    return new;
  end if;
  insert into public.together_moves (crew_id, user_id, lng, lat, metres, seconds)
  values (new.crew_id, new.user_id, new.lng, new.lat, moved, gap);
  return new;
end
$$;
create trigger log_together_move after update on public.member_locations
  for each row execute function public.log_together_move();

-- How far you've moved with a crew member in range, all time.
create function public.my_together_metres() returns float8
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(metres), 0) from public.together_moves where user_id = auth.uid()
$$;
revoke execute on function public.my_together_metres() from public, anon;
grant execute on function public.my_together_metres() to authenticated;
