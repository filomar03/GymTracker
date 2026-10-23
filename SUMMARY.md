# GymTracker — Setup Summary

A React Native app built with **Expo SDK 58** (latest stable, `expo@~58.0.17`), **TypeScript**,
**Expo Router** (file-based routing in `src/app/`), and **Expo SQLite** (`expo-sqlite@~58.0.13`).

## How it was created

1. **Scaffold**
   ```sh
   npx create-expo-app@latest GymTracker --template default
   ```
   The `default` template ships TypeScript (strict), Expo Router (`main: "expo-router/entry"`,
   `app` dir at `src/app`, typed routes enabled), React Compiler, and native tabs.

2. **Add SQLite**
   ```sh
   npx expo install expo-sqlite
   ```
   Also registered the `expo-sqlite` config plugin in `app.json` (needed only for custom native
   build options such as FTS/SQLCipher; standard SQLite works in Expo Go out of the box).

3. **Install the official Expo agent skill** (helps AI agents use the library correctly)
   ```sh
   npx --yes @expo/agent-cli@latest install expo-sqlite
   ```
   Created `.agents/skills/expo-sqlite` (symlink to the skill shipped inside
   `node_modules/expo-sqlite/skills/`).

4. **Web support for SQLite** (`metro.config.js`)
   - Allows Metro to bundle `.wasm` files (expo-sqlite runs a WASM SQLite on web).
   - Sets `Cross-Origin-Embedder-Policy: credentialless` + `Cross-Origin-Opener-Policy: same-origin`
     on the dev server so the browser exposes `SharedArrayBuffer`.
     (Serve the same headers on production web hosting, or via the `expo-router` plugin
     `headers` option on EAS Hosting.)

## Domain app integration

The app files from `../app/` and `../src/` (screen map + database layer) were integrated:

| Source file | Destination |
|---|---|
| `app/_layout.tsx` | `src/app/_layout.tsx` (merged: your `Stack`/`StatusBar` + template theme/splash shell) |
| `app/index.tsx` | `src/app/index.tsx` (replaced the template demo; redirects to `/(tabs)/workouts`) |
| `app/(tabs)/…` | `src/app/(tabs)/…` (Workouts + Progress tabs, day screen) |
| `app/workouts/{create,view,edit,tracking}` | `src/app/workouts/…` (detail screens) |
| `app/progress/session/[sessionId].tsx` | `src/app/progress/session/[sessionId].tsx` |
| `src/PlaceholderScreen.tsx` | `src/PlaceholderScreen.tsx` (imports switched to `@/` alias, `href` typed as `Href`) |
| `src/db/{types,schema,client,repositories}.ts` | `src/db/…` (domain schema, sync DB client, repositories) |

Adjustments made during integration:
- Relative `PlaceholderScreen` imports converted to the `@/*` alias (tsconfig maps `@/*` → `./src/*`).
- `PlaceholderScreen` typed `targets[].href` as expo-router's `Href` (typed routes are enabled)
  and normalized `href` for React keys.
- Removed template demo content that the new screen map supersedes: `src/app/explore.tsx`,
  `src/components/app-tabs*.tsx`, and the scaffold demo db layer `src/lib/workouts.ts`.
- The root layout keeps the template's `ThemeProvider` + animated splash overlay around your
  `Stack`; your `(tabs)` group provides the top-level tab bar (Workouts | Progress).

### Database layer (`src/db/`)

- `gymtracker.db` is opened via a lazy singleton (`client.ts` → `getDb()`) that enables
  `foreign_keys` and runs the idempotent schema from `schema.ts` on first use — screens can
  call repositories directly without a React provider.
- `schema.ts` — domain tables: `WorkoutPlan`, `Exercise`, `WorkoutExercise`, `Session`,
  `SessionExercise`, `SessionSet` (+ unique-index invariant for plan parents).
- `types.ts` — typed row shapes + joined read models (`PlanWithExercises`, `SessionWithSets`).
- `repositories.ts` — CRUD per table plus the two join reads.
- Note: this layer uses the **sync** expo-sqlite API (`openDatabaseSync`, `runSync`, ...), which
  is fine for the small local queries here but blocks the JS thread — for larger work prefer
  the async variants (see `.agents/skills/expo-sqlite/SKILL.md`).

## Project layout (key files)

```
GymTracker/
├── app.json                 # expo config: router + splash + expo-sqlite plugins, typedRoutes
├── metro.config.js          # wasm + SharedArrayBuffer headers (web SQLite)
├── src/
│   ├── app/
│   │   ├── _layout.tsx      # root: theme + splash + Stack (detail routes pushed here)
│   │   ├── index.tsx        # redirects to /(tabs)/workouts
│   │   ├── (tabs)/          # Workouts + Progress tab group
│   │   │   ├── workouts/    # home screen
│   │   │   └── progress/    # calendar + day/[date]
│   │   ├── workouts/        # create, view/[programId], edit/[programId], tracking/[programId]
│   │   └── progress/        # session/[sessionId]
│   ├── db/                  # schema.ts, types.ts, client.ts, repositories.ts
│   ├── PlaceholderScreen.tsx
│   ├── components/          # template UI (theme, splash overlay, ...)
│   ├── hooks/               # theme/color-scheme hooks
│   └── constants/theme.ts   # colors, fonts, spacing
└── .agents/skills/expo-sqlite -> node_modules/expo-sqlite/skills/expo-sqlite
```

## Useful commands

### Running
```sh
npm start                 # start dev server (Expo Go: scan the QR code)
npm run android           # start and open on Android
npm run ios               # start and open on iOS (macOS only)
npm run web               # open in browser (SQLite works on web thanks to metro.config.js)
```

### Debugging
- **Dev menu**: press `m` in the terminal (or shake the device / `⌘+M` on macOS).
- **Inspect the SQLite DB live**: dev menu → *Open expo-sqlite* — browse tables and run queries
  against the real `gymtracker.db` (handy to verify schema/repositories while screens are stubs).
- **Logs**: terminal running `npm start`, or `npx react-native log-android` / `log-ios` on device.
- **Web**: browser devtools (Network/Console); verify `crossOriginIsolated === true` to confirm
  SharedArrayBuffer is available.
- **Type check**: `npx tsc --noEmit`
- **Lint**: `npm run lint`
- **Bundling smoke test**: `npx expo export --platform web` (or `--platform android,ios`)

### Development
```sh
npx expo install <pkg>                # SDK-compatible package install
npm run reset-project                 # reset the demo content of the template (use with care:
                                      # it targets src/app and may clobber the integrated screens)
npx pod-install                       # re-run CocoaPods (iOS only, after native dep changes)
```

### Distribution (EAS — not set up yet)
```sh
npx expo eas login
npx expo eas build -p android       # build an Android APK/AAB
npx expo eas build -p ios           # build an iOS IPA (needs Apple credentials)
npx expo eas submit                 # submit a build to the stores
```

## Notes / gotchas

- Standard SQLite is included in **Expo Go** — no native rebuild needed for normal use.
  Custom native options (FTS, SQLCipher, sqlite-vec) require an EAS/dev-client build after
  configuring the `expo-sqlite` plugin in `app.json`.
- The database file is `gymtracker.db` in the app's documents directory; data persists across
  app restarts. Deleting the app deletes the data.
- Bind values with `?`/`$name` parameters — never concatenate user input into SQL
  (the repositories already do this correctly).
- Typed routes are enabled (`experiments.typedRoutes`); regenerate route types after adding
  routes by briefly running `npx expo start` (writes `.expo/types/router.d.ts`).
- Docs: https://docs.expo.dev/versions/latest/sdk/sqlite/ · https://docs.expo.dev/router/introduction/
