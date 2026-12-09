Skip to content
Upcoming scheduled maintenance

·
Some services may be temporarily unavailable during this window (15 Dec, 16:15 – 15 Dec, 17:15)

SupabaseBack to organization home
Mohammad-Houry1's Org
Free

Crew-link

main
Production


Connect

Feedback

Search...

Ctrl K

Help

Advisor Center

SQL Editor

AI Assistant

Mohammad-Houry1
Compute
New
Advisors

SQL Editor
Search queries
Search queries...



Shared

Favorites

PRIVATE (1)

Logs

Reference
View running queries
Collapse sidebar

Untitled query


Unsaved edits




Database

Save
Ctrl S

Run
Ctrl ↵
104105106107108109110111112113114115116117118119120121122123124125126127128129130
om public, anon;
grant execute on function public.create_invite() to authenticated;
grant execute on function public.invite_is_valid(text) to anon, authenticated;

-- First crew and its first invite code. Whoever redeems it first becomes admin.
with crew as (insert into public.crews (name) values ('Day Ones') returning id)
insert into public.invites (code, crew_id, expires_at)
select public.new_invite_code(), id, now() + interval '30 days' from crew
returning code as first_invite_code;

103declare

Results

Chart

1 row


Export
first_invite_code


Launch Week 16

A new launch every day, December 7 to 11.

See the launches
