-- Crew Link: removes everything setup.sql creates, so setup.sql can run again cleanly.
-- Deletes all crews, profiles and invite codes. Sign-in accounts (auth.users) stay;
-- delete those under Authentication > Users if you want them gone too.

drop table if exists public.push_tokens cascade;
drop function if exists public.register_push_token(text, text);
drop function if exists public.unregister_push_token(text);
drop table if exists public.messages;
drop table if exists public.together_totals;
drop table if exists public.together_moves;
drop table if exists public.member_locations;
drop table if exists public.relationship_events;
drop table if exists public.favors;
drop table if exists public.xp_events;
drop table if exists public.mission_votes;
drop table if exists public.mission_reports;
drop table if exists public.mission_checkins;
drop table if exists public.mission_responses;
drop table if exists public.missions;
do $$
begin
  if to_regclass('cron.job') is not null
    and exists (select 1 from cron.job where jobname = 'crew-link-hourly') then
    perform cron.unschedule('crew-link-hourly');
  end if;
  if to_regclass('cron.job') is not null
    and exists (select 1 from cron.job where jobname = 'crew-link-prune-together') then
    perform cron.unschedule('crew-link-prune-together');
  end if;
end
$$;
drop function if exists public.my_together_metres();
drop function if exists public.prune_together_moves();
drop function if exists public.log_together_move();
drop function if exists public.metres_between(float8, float8, float8, float8);
drop function if exists public.check_in_nearby(uuid);
drop function if exists public.settle_all();
drop function if exists public.apply_drift(uuid);
drop function if exists public.reward_checkin_reply();
drop function if exists public.set_vibe(text);
drop function if exists public.admin_rename_crew(text);
drop function if exists public.admin_set_phrases(text[]);
drop function if exists public.admin_set_admin(uuid, boolean);
drop function if exists public.admin_remove_member(uuid);
drop function if exists public.admin_revoke_invite(text);
drop function if exists public.is_crew_admin();
drop function if exists public.set_photo(boolean);
drop function if exists public.cancel_favor(uuid);
drop function if exists public.confirm_favor(uuid);
drop function if exists public.complete_favor(uuid);
drop function if exists public.award_pair(uuid, uuid, uuid, int, text, uuid, uuid);
drop function if exists public.settle_due();
drop function if exists public.cancel_mission(uuid);
drop function if exists public.vote_mission(uuid, text, timestamptz);
drop function if exists public.end_mission(uuid, timestamptz);
drop function if exists public.check_in(uuid);
drop function if exists public.settle_mission(uuid);
drop function if exists public.is_crew_mission(uuid);
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();
drop function if exists public.create_invite();
drop function if exists public.invite_is_valid(text);
drop function if exists public.name_is_free(text);
drop function if exists public.new_invite_code();
drop table if exists public.invites;
drop table if exists public.profiles;
drop table if exists public.crews;
drop function if exists public.my_crew();

-- Crew photos (06): the policies. Supabase blocks deleting files with SQL, so
-- empty and delete the crew-photos bucket under Storage before running setup again.
drop policy if exists "crew sees crew photos" on storage.objects;
drop policy if exists "upload own photo" on storage.objects;
drop policy if exists "replace own photo" on storage.objects;
drop policy if exists "remove own photo" on storage.objects;
