# GymTracker — Setup Summary

A React Native app built with **Expo SDK 58** (latest stable, `expo@~58.0.17`), **TypeScript**,
**Expo Router** (file-based routing in `src/app/`), and **Expo SQLite** (`expo-sqlite@~58.0.13`).

## How it was created

1. **Scaffold**
   ```sh
   npx create-expo-app@latest GymTracker --template default
   ```
   The `default` template already ships TypeScript (strict), Expo Router (`main: "expo-router/entry"`,
   `app` dir at `src/app`, typed routes enabled), React Compiler, and native tabs.

2. **Add SQLite**
   ```sh
   npx expo install expo-sqlite
   ```
   This also registered the `expo-sqlite` config plugin in `app.json` (needed for custom native
   build options such as FTS/SQLCipher; standard SQLite works in Expo Go out of the box).

3. **Install the official Expo agent skill** (optional, helps AI agents use the library correctly)
   ```sh
   npx --yes @expo/agent-cli@latest install expo-sqlite
   ```
   Created `.agents/skills/expo-sqlite` (symlink to the skill shipped inside
   `node_modules/expo-sqlite/skills/`).

4. **Wired the database into the app**
   - `src/app/_layout.tsx` — wraps the app in `<SQLite.SQLiteProvider databaseName="gymtracker.db"
     onInit={...}>` so the DB is opened once and migrated before any screen renders.
   - `src/lib/workouts.ts` — schema migration (tracked with `PRAGMA user_version`, in a transaction)
     plus typed helpers: `addWorkout`, `getWorkouts`, `deleteWorkout`. Uses the modern async API
     (`runAsync` / tagged-template `db.sql` queries with bound parameters).
   - `src/app/index.tsx` — demo screen: log a workout (exercise, sets, reps, kg) and see a
     persistent list of recent workouts. Screens read the DB via `useSQLiteContext()`.

5. **Web support for SQLite** (`metro.config.js`)
   - Allows Metro to bundle `.wasm` files (expo-sqlite runs a WASM SQLite on web).
   - Sets `Cross-Origin-Embedder-Policy: credentialless` + `Cross-Origin-Opener-Policy: same-origin`
     on the dev server so the browser exposes `SharedArrayBuffer`.
     (Serve the same headers on production web hosting, or via the `expo-router` plugin
     `headers` option on EAS Hosting.)

6. **Verified**
   - `npx tsc --noEmit` — clean
   - `npm run lint` — clean (fixed two template files that tripped the new
     `react-hooks/set-state-in-effect` rule: `src/components/app-tabs.web.tsx` ref typing,
     and `src/hooks/use-color-scheme.web.ts` rewritten with `useSyncExternalStore`)
   - `npx expo export --platform web` — bundles fine (includes `wa-sqlite.wasm`)
   - `npx expo start` — dev server boots and serves the app

## Project layout (key files)

```
GymTracker/
├── app.json                 # expo config: router + splash + expo-sqlite plugins
├── metro.config.js          # wasm + SharedArrayBuffer headers (web SQLite)
├── src/
│   ├── app/
│   │   ├── _layout.tsx      # root layout: theme + SQLiteProvider (DB init/migration)
│   │   ├── index.tsx        # Home tab: workout logger + persistent list
│   │   └── explore.tsx      # Explore tab (template)
│   ├── components/          # themed UI components (tabs, text, views, ...)
│   ├── lib/workouts.ts      # SQLite schema migration + CRUD helpers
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
- **Inspect the SQLite DB live**: in the dev menu choose the expo-sqlite entry
  ("Open expo-sqlite") — browse tables and run queries against the real app database.
- **Logs**: watch the terminal where `npm start` runs, or use `npx react-native log-android` /
  `npx react-native log-ios` on a device.
- **Web**: browser devtools (Network/Console); verify `crossOriginIsolated === true` in the
  console to confirm SharedArrayBuffer is available.
- **Type check**: `npx tsc --noEmit`
- **Lint**: `npm run lint`
- **Bundling smoke test**: `npx expo export --platform web` (or `--platform android,ios`)

### Development
```sh
npx expo install <pkg>          # SDK-compatible package install
npx expo customize metro.config.js   # (already done here) copy a config file to customize
npm run reset-project           # reset the demo content of the template
npx pod-install                 # re-run CocoaPods (iOS only, after native dep changes)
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
- Prefer async methods (`runAsync`, `getFirstAsync`, ...) for app code; sync variants block the
  JS thread. Bind values with `?`/`$name` parameters — never concatenate user input into SQL.
- Schema changes: bump `DB_VERSION` in `src/lib/workouts.ts` and add an
  `if (version.user_version < N)` migration step inside the transaction (see the skill docs at
  `.agents/skills/expo-sqlite/SKILL.md` for patterns incl. transactions and `kv-store`).
- Docs for this SDK: https://docs.expo.dev/versions/latest/sdk/sqlite/ and
  https://docs.expo.dev/router/introduction/
