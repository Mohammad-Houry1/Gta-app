# Crew Link backend: accounts and invitations

## Why

The app's sign-in and registration are previews: anyone can type any email, and the only invite code is the hardcoded `DAYONES-04`. A real crew needs real accounts, online all the time, so phones can later share missions, locations and notifications. This step builds the smallest backend that does that, for free.

## Goals

- Register with name, email, password and a crew invite code.
- Sign in, stay signed in after closing the app, sign out.
- A crew member creates an invite code; each code works once, expires after 7 days, and a crew holds at most 6 people.
- An `is_admin` flag on profiles, so the in-app admin page can come later.

## Non-goals (later steps)

- Moving missions, favors, places, ranks and text out of `data.js`.
- The admin page itself, password reset.
- Live crew data (locations, chat, XP), push notifications.
- Hosting the app itself (Vercel, free, is the likely pick).

## Approach

Picked: the user's own free Supabase project, independent of Lovable. Supabase Auth gives registration, sessions and sign-out; Postgres holds crews and invites; it stays online without a PC running.

Rejected: Laravel + MongoDB (needs a server to host, nothing free and always-on), Docker on the PC (offline when the PC is), Lovable Cloud (the user doesn't want the project tied to Lovable).

Free-tier catch: a project pauses after 7 days with no activity; restoring it from the dashboard keeps the data.

## Design

- **Tables** (created by an SQL file the user pastes into the Supabase SQL editor, kept in the repo as `supabase/setup.sql`):
  - `crews`: id, name, created_at.
  - `profiles`: id (= auth user id), crew_id, name, is_admin, created_at.
  - `invites`: code, crew_id, created_by, expires_at, used_by, used_at.
- **Row-level security:** a member reads only their own crew, its profiles and its invites.
- **Database functions:**
  - `redeem_invite(code, name)`: after sign-up, checks the code (exists, unused, unexpired, crew under 6), creates the profile and marks the code used, all in one step. A bad code deletes nothing and returns a clear error; the account exists but has no crew until a valid code is redeemed.
  - `create_invite()`: any crew member; returns a new code like `CREW-7K2Q`.
- **First crew:** the setup SQL creates "Day Ones" and one starting invite code; the first person to redeem it becomes admin.
- **App:** `@supabase/supabase-js` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local` (git-ignored). The account screen uses real sign-up, sign-in and sign-out; the session survives closing the app; the demo invite hint goes away. Signed-in members get a "Create invite" action.
- **Email confirmation:** turned off in the Supabase dashboard for now so friends can sign in straight away.

## Left to the builder

Validation messages, code alphabet, where the "Create invite" button sits.
