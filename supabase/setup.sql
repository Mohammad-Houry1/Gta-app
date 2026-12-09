-- Crew Link: accounts, crews and invite codes.
-- Paste into Supabase > SQL Editor and run once. The last result shows the first invite code.

create table public.crews (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  crew_id uuid not null references public.crews on delete cascade,
  name text not null check (char_length(name) between 1 and 32),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.invites (
  code text primary key,
  crew_id uuid not null references public.crews on delete cascade,
  created_by uuid references auth.users on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references auth.users on delete set null,
  used_at timestamptz
);

alter table public.crews enable row level security;
alter table public.profiles enable row level security;
alter table public.invites enable row level security;

-- The signed-in member's crew. Security definer so policies can call it without recursion.
create function public.my_crew() returns uuid
language sql stable security definer set search_path = '' as $$
  select crew_id from public.profiles where id = auth.uid()
$$;

-- Members read only their own crew. No write policies: writes go through the functions below.
create policy "read own crew" on public.crews for select using (id = public.my_crew());
create policy "read crew profiles" on public.profiles for select using (crew_id = public.my_crew());
create policy "read crew invites" on public.invites for select using (crew_id = public.my_crew());

-- CREW-XXXXXX from an alphabet without look-alike characters.
create function public.new_invite_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := uuid_send(gen_random_uuid());
  result text := 'CREW-';
begin
  for i in 0..5 loop
    result := result || substr(alphabet, 1 + get_byte(bytes, i) % 31, 1);
  end loop;
  return result;
end
$$;

-- Lets the sign-up form say "bad code" before creating an account.
create function public.invite_is_valid(invite_code text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.invites i
    where i.code = upper(trim(invite_code))
      and i.used_at is null
      and i.expires_at > now()
      and (select count(*) from public.profiles p where p.crew_id = i.crew_id) < 6
  )
$$;

-- Runs inside sign-up: a bad code, used code, expired code or full crew cancels the whole sign-up.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := upper(trim(new.raw_user_meta_data ->> 'invite_code'));
  v_name text := left(trim(new.raw_user_meta_data ->> 'name'), 32);
  v_invite public.invites;
begin
  select * into v_invite from public.invites where code = v_code for update;
  if not found or v_invite.used_at is not null or v_invite.expires_at <= now() then
    raise exception 'INVITE_INVALID';
  end if;
  if (select count(*) from public.profiles where crew_id = v_invite.crew_id) >= 6 then
    raise exception 'CREW_FULL';
  end if;
  insert into public.profiles (id, crew_id, name, is_admin)
  values (
    new.id,
    v_invite.crew_id,
    coalesce(nullif(v_name, ''), 'Crew member'),
    not exists (select 1 from public.profiles where crew_id = v_invite.crew_id)
  );
  update public.invites set used_by = new.id, used_at = now() where code = v_code;
  return new;
end
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Any crew member makes a new single-use code.
create function public.create_invite() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_crew uuid := public.my_crew();
  v_code text;
begin
  if v_crew is null then
    raise exception 'NOT_IN_CREW';
  end if;
  loop
    v_code := public.new_invite_code();
    exit when not exists (select 1 from public.invites where code = v_code);
  end loop;
  insert into public.invites (code, crew_id, created_by) values (v_code, v_crew, auth.uid());
  return v_code;
end
$$;

revoke execute on function public.new_invite_code() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.create_invite() from public, anon;
grant execute on function public.create_invite() to authenticated;
grant execute on function public.invite_is_valid(text) to anon, authenticated;

-- First crew and its first invite code. Whoever redeems it first becomes admin.
with crew as (insert into public.crews (name) values ('Day Ones') returning id)
insert into public.invites (code, crew_id, expires_at)
select public.new_invite_code(), id, now() + interval '30 days' from crew
returning code as first_invite_code;
