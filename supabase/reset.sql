-- Crew Link: removes everything setup.sql creates, so setup.sql can run again cleanly.
-- Deletes all crews, profiles and invite codes. Sign-in accounts (auth.users) stay;
-- delete those under Authentication > Users if you want them gone too.

drop table if exists public.xp_events;
drop table if exists public.mission_votes;
drop table if exists public.mission_reports;
drop table if exists public.mission_checkins;
drop table if exists public.mission_responses;
drop table if exists public.missions;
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
