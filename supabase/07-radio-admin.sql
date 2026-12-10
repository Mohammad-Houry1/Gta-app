-- Crew Link: Radio (crew channel and private chats) and the crew admin page.
-- Paste into Supabase > SQL Editor and run once, after 06-locations-photos-drift.sql.

-- 1. Crew settings the admin edits, and the crew's vibe anyone can set.
alter table public.crews
  add column quick_phrases text[] not null default array[
    'I''m outside.', 'On my way.', 'Running late.', 'Come downstairs.', 'Where are you?', 'Let''s go.'
  ],
  add column vibe text not null default 'No plans. Good vibes.';

-- 2. Messages: recipient null is the crew channel, otherwise a private chat.
-- kind: text, checkin (a Check In), reply (an answer to one, reply_to), meetup.
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  crew_id uuid not null default public.my_crew() references public.crews on delete cascade,
  sender uuid not null default auth.uid() references auth.users on delete cascade,
  recipient uuid references auth.users on delete cascade,
  body text not null check (length(body) between 1 and 500),
  kind text not null default 'text' check (kind in ('text', 'checkin', 'reply', 'meetup')),
  reply_to uuid references public.messages on delete set null,
  mission_id uuid references public.missions on delete set null,
  created_at timestamptz not null default now(),
  check (recipient is null or recipient <> sender)
);
create index messages_crew_time on public.messages (crew_id, created_at);
alter table public.messages enable row level security;

-- The crew channel for the whole crew; a private chat only for its two people.
create policy "read crew radio" on public.messages
  for select using (
    crew_id = public.my_crew()
    and (recipient is null or sender = auth.uid() or recipient = auth.uid())
  );
create policy "send on the radio" on public.messages
  for insert with check (
    crew_id = public.my_crew()
    and sender = auth.uid()
    and kind in ('text', 'checkin', 'reply', 'meetup')
    and (
      recipient is null
      or exists (select 1 from public.profiles where id = recipient and crew_id = public.my_crew())
    )
  );
alter publication supabase_realtime add table public.messages;

-- 3. Check In answered within an hour: +1 for the pair, once a day.
alter table public.relationship_events drop constraint relationship_events_reason_check;
alter table public.relationship_events
  add constraint relationship_events_reason_check
  check (reason in ('mission', 'no_show', 'favor', 'drift', 'checkin'));
create unique index relationship_checkin_daily
  on public.relationship_events (user_a, user_b, period) where reason = 'checkin';

create function public.reward_checkin_reply() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  asked public.messages;
begin
  if new.kind <> 'reply' or new.reply_to is null then return new; end if;
  select * into asked from public.messages where id = new.reply_to;
  if asked.kind <> 'checkin' or asked.recipient <> new.sender
    or new.created_at > asked.created_at + interval '1 hour' then
    return new;
  end if;
  insert into public.relationship_events (crew_id, user_a, user_b, amount, reason, period)
  values (
    new.crew_id, least(asked.sender, new.sender), greatest(asked.sender, new.sender),
    1, 'checkin', current_date
  )
  on conflict do nothing;
  return new;
end
$$;
create trigger on_checkin_reply after insert on public.messages
  for each row execute function public.reward_checkin_reply();

-- Anyone in the crew sets tonight's vibe.
create function public.set_vibe(p_vibe text) returns void
language sql security definer set search_path = '' as $$
  update public.crews set vibe = left(trim(p_vibe), 60) where id = public.my_crew()
$$;

-- 4. Admin: only a crew admin can call these.
create function public.is_crew_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

create function public.admin_rename_crew(p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_crew_admin() then raise exception 'NOT_ADMIN'; end if;
  if length(trim(p_name)) not between 1 and 32 then raise exception 'BAD_NAME'; end if;
  update public.crews set name = trim(p_name) where id = public.my_crew();
end
$$;

create function public.admin_set_phrases(p_phrases text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_crew_admin() then raise exception 'NOT_ADMIN'; end if;
  update public.crews
  set quick_phrases = (
    select coalesce(array_agg(left(trim(p), 40)), '{}')
    from unnest(p_phrases[1:8]) p where trim(p) <> ''
  )
  where id = public.my_crew();
end
$$;

-- Makes a member admin or not. The crew always keeps at least one admin.
create function public.admin_set_admin(p_user uuid, p_admin boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_crew_admin() then raise exception 'NOT_ADMIN'; end if;
  if not p_admin and (
    select count(*) from public.profiles where crew_id = public.my_crew() and is_admin and id <> p_user
  ) = 0 then
    raise exception 'LAST_ADMIN';
  end if;
  update public.profiles set is_admin = p_admin where id = p_user and crew_id = public.my_crew();
end
$$;

-- Removes someone from the crew: they keep their account but see nothing of it.
create function public.admin_remove_member(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_crew_admin() then raise exception 'NOT_ADMIN'; end if;
  if p_user = auth.uid() then raise exception 'NOT_YOURSELF'; end if;
  delete from public.member_locations where user_id = p_user;
  delete from public.profiles where id = p_user and crew_id = public.my_crew();
end
$$;

create function public.admin_revoke_invite(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_crew_admin() then raise exception 'NOT_ADMIN'; end if;
  update public.invites set expires_at = now()
  where code = p_code and crew_id = public.my_crew() and used_at is null;
end
$$;

revoke execute on function public.reward_checkin_reply() from public, anon, authenticated;
revoke execute on function public.set_vibe(text) from public, anon;
revoke execute on function public.admin_rename_crew(text) from public, anon;
revoke execute on function public.admin_set_phrases(text[]) from public, anon;
revoke execute on function public.admin_set_admin(uuid, boolean) from public, anon;
revoke execute on function public.admin_remove_member(uuid) from public, anon;
revoke execute on function public.admin_revoke_invite(text) from public, anon;
grant execute on function public.set_vibe(text) to authenticated;
grant execute on function public.admin_rename_crew(text) to authenticated;
grant execute on function public.admin_set_phrases(text[]) to authenticated;
grant execute on function public.admin_set_admin(uuid, boolean) to authenticated;
grant execute on function public.admin_remove_member(uuid) to authenticated;
grant execute on function public.admin_revoke_invite(text) to authenticated;

-- Crew name, vibe and phrases update live; so does the roster when an admin changes it.
alter publication supabase_realtime add table public.crews, public.profiles;
