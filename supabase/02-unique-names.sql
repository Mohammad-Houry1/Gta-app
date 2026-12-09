-- Crew Link: display names are unique (ignoring upper/lower case).
-- Paste into Supabase > SQL Editor and run once, after setup.sql.

create unique index profiles_name_unique on public.profiles (lower(name));

-- Lets the sign-up form say "name taken" before creating an account.
create function public.name_is_free(display_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.profiles where lower(name) = lower(trim(display_name))
  )
$$;

grant execute on function public.name_is_free(text) to anon, authenticated;
