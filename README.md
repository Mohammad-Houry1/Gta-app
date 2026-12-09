# Crew Link

Day Ones is a mobile-first crew app prototype. The UI is React and JavaScript, served by Vite. Missions, messages, and preferences use demo data and reset when the app reloads.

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

Open **Settings → Account preview** to try sign-in or registration. Use test details and the demo invite code shown in the form.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/08495c7c-2ba0-4089-91a3-3f6ca5387110).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
