# Monkee

Day Ones is a mobile-first private crew app. The UI is React and JavaScript, served by Vite, and every crew, mission, message and stat comes from Supabase. You sign in with a crew account; there is no demo mode.

## Run locally

- `npm ci` installs the dependencies.
- `npm run dev` starts Vite.
- `npm test` runs the app and crew rule tests.
- `npm run build` builds the app into `dist/`.

Serve the build over HTTPS to add it to your phone home screen. It launches in standalone mode from its app icon.

## Android test install

With Android Studio's SDK (API 36), JDK 21, and Node.js 24 installed, run `npm run build:android`. It packages the frontend as `dist-native/Monkee.apk`. The installer bundles the app and its fonts. Live street tiles need internet. On the Map screen, **Use my location** starts foreground GPS on that device, and turning on Ghost Mode pauses it.

## Product docs

- [Full feature roadmap](roadmap.md)
- [V1 scope and architecture](docs/v1.md)
- [Visual reference guide](docs/design-reference.md)

## Backend

Put `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `VITE_MAPBOX_TOKEN` in `.env.local`. In Supabase > SQL Editor, run `supabase/setup.sql`, then each numbered file in `supabase/` in order. `supabase/reset.sql` removes everything so you can start again.

Distance together and heat zones come from shared locations: while two crew members share their location within 150 m of each other, `09-together.sql` logs how far and how long they move together.

Push notifications (Android app): `11-push.sql` stores each phone's push address, and the `send-push` function in `supabase/functions/` sends new missions and Radio messages to the crew. The function needs the Supabase secret `FIREBASE_SERVICE_ACCOUNT` (the Firebase service account JSON).

## Art

The source images live in `art/`: `splash-portrait.jpg` (1290×2796), `splash-wide.jpg` (2560×1440), `app-icon.png` (1024×1024), `monkee-logo.png` (transparent) and `notification-icon.png` (white on transparent, 96×96). After changing any of them, run `python scripts/make-art.py` to remake the web images, app icons, favicon and Android icons.
