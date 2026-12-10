-- Push notifications for the Android app. One row per phone, so the send-push
-- function knows where to deliver. Phones register through the two functions
-- below; the table has no policies, so only the send-push function (service
-- role) reads it. Run after 10-prune-together.sql.

create table public.push_tokens (
  token text primary key,
  user_id uuid not null references auth.users on delete cascade,
  platform text not null default 'android',
  updated_at timestamptz not null default now()
);
alter table public.push_tokens enable row level security;
create index push_tokens_user on public.push_tokens (user_id);

-- A phone that signs in as someone else moves to that account.
create function public.register_push_token(p_token text, p_platform text default 'android')
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.push_tokens (token, user_id, platform)
  values (p_token, auth.uid(), p_platform)
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
$$;

-- Called on sign-out, so a signed-out phone stops getting the crew's pushes.
create function public.unregister_push_token(p_token text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
$$;

revoke all on function public.register_push_token(text, text) from public, anon;
revoke all on function public.unregister_push_token(text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;
