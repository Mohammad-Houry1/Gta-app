-- Crew Link: keeps together_moves small. Each night, moves older than 35 days
-- (heat zones only use this month) fold into one running total per member, so
-- DISTANCE TOGETHER stays exact.
-- Paste into Supabase > SQL Editor and run once, after 09-together.sql.

create table public.together_totals (
  user_id uuid primary key references auth.users on delete cascade,
  metres float8 not null default 0
);
alter table public.together_totals enable row level security;
-- No policies: only the functions below read or write it.

create function public.prune_together_moves() returns void
language plpgsql security definer set search_path = '' as $$
declare
  cutoff timestamptz := now() - interval '35 days';
begin
  insert into public.together_totals (user_id, metres)
  select user_id, sum(metres) from public.together_moves where at < cutoff group by user_id
  on conflict (user_id) do update set metres = public.together_totals.metres + excluded.metres;
  delete from public.together_moves where at < cutoff;
end
$$;
revoke execute on function public.prune_together_moves() from public, anon, authenticated;

select cron.schedule('crew-link-prune-together', '30 3 * * *', 'select public.prune_together_moves()');

-- Folded-in distance plus the moves still in the table.
create or replace function public.my_together_metres() returns float8
language sql stable security definer set search_path = '' as $$
  select coalesce((select metres from public.together_totals where user_id = auth.uid()), 0)
    + coalesce((select sum(metres) from public.together_moves where user_id = auth.uid()), 0)
$$;
