## Crew prototype architecture
- Author feature screens and data in React JavaScript under `src/components/crew`. Use the Vite React entry point and CSS modules for component-level styles.
- All crew data comes from Supabase; there is no demo mode or sample data. Signed out, the app shows only the sign-in screen.
- Home-screen support uses a manifest and app icons. Location sharing and alerts work while the app is open; background location and push need the native app.
- Centralize crew palette and original art references in global CSS; all app interactions use the shared Button component.
