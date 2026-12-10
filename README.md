# Crew Link

Day Ones is a mobile-first private crew app. The UI is React and JavaScript, served by Vite, and every crew, mission, message and stat comes from Supabase. You sign in with a crew account; there is no demo mode.

## Run locally

- `npm ci` installs the dependencies.
- `npm run dev` starts Vite.
- `npm test` runs the app and crew rule tests.
- `npm run build` builds the app into `dist/`.

Serve the build over HTTPS to add it to your phone home screen. It launches in standalone mode from its app icon.

## Android test install

With Android Studio's SDK (API 36), JDK 21, and Node.js 24 installed, run `npm run build:android`. It packages the frontend as `dist-native/CrewLink.apk`. The installer bundles the app and its fonts. Live street tiles need internet. On the Map screen, **Use my location** starts foreground GPS on that device, and turning on Ghost Mode pauses it.

## Product docs

- [Full feature roadmap](roadmap.md)
- [V1 scope and architecture](docs/v1.md)
- [Visual reference guide](docs/design-reference.md)

## Backend

Put `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `VITE_MAPBOX_TOKEN` in `.env.local`. In Supabase > SQL Editor, run `supabase/setup.sql`, then each numbered file in `supabase/` in order. `supabase/reset.sql` removes everything so you can start again.

Distance together and heat zones come from shared locations: while two crew members share their location within 150 m of each other, `09-together.sql` logs how far and how long they move together.
