# Design

## Context

See proposal.md (Why) for motivation and `specs/automated-testing/spec.md` for the requirements. This section covers only the facts that shape the harness.

- **Data access is synchronous.** `src/db/client.ts` wraps the sync API of `expo-sqlite`: `openDatabaseSync`, `execSync`, `runSync` (for `lastInsertRowId`), `getAllSync`, `getFirstSync` and `withTransactionSync`. `getDb()` caches one handle and runs `PRAGMA foreign_keys = ON; SCHEMA` only the first time. `transaction()` joins an enclosing transaction through a module-level depth counter.
- **Services are the only DB users** (R-LAYER-1/2). Screens call them synchronously inside `attempt()`, which turns a thrown error into a dialog. As a result, nearly every rule can be tested at the service level against real SQL, and screen tests can check the database state left after a user action.
- **Some state lives at module level and outlives a render**: the dialog queue (`src/components/dialog.tsx`), the tracking `timerCache` (`src/utils/tracking-timers.ts`) and the client's cached handle and transaction depth.
- **Time comes from `Date`**: `new Date().toISOString()` for `started_at`/`ended_at`, `Date.now()` for timer deadlines, and a 250 ms `setInterval` tick. Day keys are the first 10 characters of a UTC ISO string. Display strings use the device locale (`toLocale*String(undefined, …)`).
- **Native-only pieces**: the community slider, `expo-symbols`, `react-native-svg`, Reanimated 4 with worklets, gesture-handler 3 hook gestures, `Vibration`, `AppState`, and the local `modules/volume-key`. `requireOptionalNativeModule` returns null off-device, so `captureVolumeDown` already does nothing there.
- **Expo SDK 58**: `jest-expo` requires Jest 30, and `expo-router/testing-library` requires `@testing-library/react-native` ≥ 14. `renderRouter` and the `testRouter` methods are async (verified against docs.expo.dev for v58). Test files must not live in `src/app/`. The Expo docs recommend against snapshot tests.
- **No test tooling exists yet.** Node is 24, so `node:sqlite` (`DatabaseSync`) is available with no flag.

## Goals / Non-Goals

**Goals:**
- One harness for both kinds of test. Service tests and screen tests share the same real-SQL database and the same consistency checker, so every screen interaction can also be checked at the data level.
- Tests check outcomes (rows in the database, visible text, navigation), not calls. They keep working when the `add-debug-logging` change wraps the service functions.
- Failures can be reproduced: fixed TZ and locale, a fake clock, seeded randomness.

**Non-Goals:**
- Testing native rendering, worklet execution, real gestures or animation frames. Their JavaScript callbacks and the pure math behind them are tested instead.
- Testing the web build (`*.web.ts` variants) or the Android `volume-key` Kotlin code.
- Mutation testing and performance benchmarks.

## Decisions

### D1. Runner: `jest-expo` preset on Jest 30
`jest-expo` uses the app's own Babel preset (React Compiler included) and ships React Native module mocks. It is the documented path for SDK 58. *Alternatives:* Vitest has no first-class React Native or Expo transform. A bare `react-native` Jest preset misses the Expo module mocks. Config goes in `jest.config.js` rather than `package.json` so it can carry comments, `globalSetup`, setup files and coverage settings. Install with `npx expo install jest-expo jest @types/jest @testing-library/react-native --dev`, which picks SDK-compatible versions.

### D2. SQLite: a `node:sqlite` adapter in place of `expo-sqlite`
`jest.config.js` maps `expo-sqlite` to `test/sqlite/expo-sqlite.ts`. Its `openDatabaseSync()` returns an object that implements exactly the methods `client.ts` uses, on top of `DatabaseSync(':memory:')`:
- `execSync(sql)` → `exec`
- `runSync(sql, params)` → `{ lastInsertRowId, changes }`
- `getAllSync` → rows copied into plain objects (`node:sqlite` returns null-prototype objects, which break `toEqual`)
- `getFirstSync` → first row or `null`
- `withTransactionSync(fn)` → `BEGIN` / `COMMIT`, with `ROLLBACK` and rethrow on error. This matches expo-sqlite.

The real code path in `client.ts` and `repositories.ts` therefore runs unmodified. *Alternatives:*
- Mocking `@/db/client` with JavaScript arrays: it would not test the SQL, which holds the recursive chain CTE, ordering, unique indexes and foreign keys.
- `better-sqlite3`: a native build dependency the project doesn't need on Node ≥ 22.13.
- `sql.js`: initialises asynchronously and runs slower.

`__tests__/db/adapter-contract.test.ts` pins the semantics the services rely on: `lastInsertRowId`, `getFirstSync` → `null`, NaN binds as NULL, a REAL column round-trips its value, a rollback discards writes, and a Promise-returning callback is rejected by `transaction()`.

### D3. A fresh database per test without resetting modules
`getDb()` caches its handle, so the adapter returns one long-lived wrapper and `test/db.ts#resetDb()` swaps the `DatabaseSync` inside it. Because `getDb()` migrates only once, `resetDb()` itself runs `PRAGMA foreign_keys = ON` plus the app's exported `SCHEMA`. A global `beforeEach` (in `test/setup/after-env.ts`) calls `resetDb()`, clears `timerCache` and asserts `transactionDepth` is back to 0, checked through behaviour: a fresh `transaction()` commits. *Alternative:* `jest.resetModules()` before each test. It would give rendered components a different dialog store and `timerCache` from the ones the test imports, and it is slow.

### D4. The consistency checker is SQL run in a global `afterEach`
`test/invariants.ts#assertDbConsistent()` runs a fixed list of queries and reports every violation found, with row ids. The list:
- `PRAGMA foreign_key_check`
- `PRAGMA integrity_check`
- R-INV-1: duplicate `parent_id`
- R-INV-2: more than one active plan per chain, or an active plan that has a child
- R-INV-3: a hidden plan with no session and no child
- R-INV-4: more than one session with `ended_at` NULL
- every plan resolves to a chain that contains it (no cycles)
- `WorkoutExercise.position` runs 1..n per plan
- `SessionExercise.wk_ex_id` belongs to the session's own `workout_id`, with one per plan exercise
- `SessionSet.set_idx` runs 1..sets per session exercise, with no duplicates (the schema has no unique index for this)
- weights finite, ≥ 0 and equal to `round(w, 3)`
- reps integer ≥ 0
- feedback is NULL or non-blank
- titles and names non-blank and trimmed
- `ended_at ≥ started_at`

It runs in a global `afterEach`, so every test is checked by default. Multi-step tests also call it between steps. Tests that build a corrupt database on purpose (the cycle case of `getChainIds`) opt out with `allowInconsistentDb()`.

### D5. "Nothing persisted" by snapshot, failures injected by trigger
- `snapshotDb()` reads all six tables ordered by id. `expectRejectedUnchanged(fn, message?)` takes a snapshot, expects `fn` to throw (optionally matching `message`), then expects an identical snapshot.
- `failOn(table, 'INSERT' | 'UPDATE' | 'DELETE', whenSql?)` creates a `TEMP TRIGGER … BEGIN SELECT RAISE(ABORT, 'injected'); END`. It makes the *n*-th write of a real operation fail inside the real transaction (for example, the third `SessionSet` insert of `startSession`, the `hidden = 1` update of `modifyPlan`, or the ancestor delete of the deferred walk).
- *Alternative:* `jest.spyOn` on repository functions so they throw. That is tied to the module structure, does not survive the logging wrappers, and would not prove the SQL transaction rolls back.

### D6. Write auditing by trigger, not spies
`recordWrites()` installs TEMP triggers that log every INSERT, UPDATE and DELETE on the six tables into a temp `_audit` table (table, op, row id, changed columns). Rules about which values get written are checked against it:
- R-SESS-4: only changed values are written.
- R-TRK-14: Complete writes no set values.
- R-TRK-5: a cascade writes only sets without history.
- R-TRK-13: an untouched prefill is not rewritten as a different value.

These tests stay independent of how services are wrapped or imported.

### D7. Time, time zone and locale
- `test/setup/global-setup.js` sets `TZ=UTC` and `LANG=en_GB.UTF-8` before the workers start, so `toLocale*String(undefined, …)` produces day-first, 24 h strings (`"21 Oct"`, `"14:32"`), the same forms the spec strings use. The SG-1 test sets `process.env.TZ = 'Europe/Rome'` at runtime (Node re-reads it) and restores it.
- DB tests use Jest modern fake timers. `test/factories.ts#at(iso)` calls `jest.setSystemTime`, so `started_at`, `ended_at`, MRU order and durations are exact.
- Timer tests advance with `await act(() => jest.advanceTimersByTimeAsync(ms))`.
- History fixtures go through the real `startSession → updateSet → completeSession` path at chosen instants (`trackSession(planId, { at, sets, feedback, end })`). Rows are never inserted by hand, so seeds and feedback are produced exactly as in the app.

### D8. Randomized sequences: a built-in seeded PRNG, no `fast-check`
`test/random.ts` implements mulberry32. `__tests__/services/random-sequences.test.ts` draws weighted operations:
- create (valid and invalid input)
- modify (clone, title-only, tips-only)
- delete
- reactivate
- start
- updateSet (valid and invalid)
- setFeedback
- complete
- deleteSession
- runDeferredHardDelete

Ids are drawn from existing plans and sessions, archived ones, and bogus ids. After each step it runs `assertDbConsistent()`. If the step threw, it also checks that the snapshot is unchanged. A failure message names the seed, the step index and the operation. The default run is 6 seeds × 250 steps; `TEST_SEEDS=…` runs other seeds locally. *Alternative:* `fast-check` would add a dependency for shrinking, which a 250-step operation log does not need.

### D9. Screens render through the real router and layouts
`test/render.tsx#renderApp(initialUrl)` calls `renderRouter` on the real `src/app` directory (the fixture-path form), so the real root layout (`DialogHost`), the tabs layout (`InProgressSessionProvider`, `ResumeTabBar`) and the nested stacks are mounted. Navigation is asserted with `toHavePathname` and `toHaveSearchParams`, and pushed and popped with an awaited `testRouter`. If the fixture form can't load `src/app` under Jest, the fallback is the inline-map form with the real route modules imported by path; the helper API stays the same. Leaf components (dialog host, rest timer, set row, graph, calendar, picker, replay view, plan form) are rendered directly with `render`. Queries prefer `getByRole`, `getByLabelText` and `getByText`, which the code already exposes through `accessibilityLabel`s (for example `More reps for set 2`, `Start rest timer` and `Delete exercise`).

### D10. Native fakes in `test/mocks/`, all controllable
- **`@react-native-community/slider`**: a host View with `accessibilityRole="adjustable"` that carries `minimumValue`, `maximumValue`, `value` and `step`. Tests fire `slidingComplete` and `valueChange`.
- **`expo-symbols`**: `SymbolView` becomes a plain View.
- **`react-native-svg`**: use `jest-expo`'s mock if one exists. Otherwise each element becomes a host component that keeps its props, so `Circle` `onPress` can be fired and `strokeDasharray`, `r` and `fill` can be read.
- **`@/modules/volume-key`**: `captureVolumeDown` records the armed callback. `pressVolumeDown()` fires it, and `isVolumeArmed()` reports whether it is armed.
- **`Vibration`**: `jest.spyOn(Vibration, 'vibrate' | 'cancel')`.
- **`AppState`**: a fake `addEventListener` that records listeners, plus `setAppState('background' | 'active')`.
- **`expo-splash-screen` and `AnimatedSplashOverlay`**: no-ops, because the overlay would sit over every screen.
- **Reanimated, worklets and gesture-handler**: their official Jest setups, checked against the installed versions' docs at apply time.

Drag-to-reorder is driven through `ExerciseRow`'s JavaScript callbacks (`onDragStart` / `onDragMove` / `onDragEnd`) and `onLayout` heights. The gesture-handler 3 `jest-utils` are used where they support hook gestures; otherwise the test calls the callback props on the rendered row element directly. The worklet bodies are not tested (Non-Goals).

### D11. Test-only exports for pure helpers in components, never in route files
These module-private pure functions gain `export` with no other change:
- `plan-form.tsx`: `slotTops`, `listHeight`, `measuredHeights`, `reorderOffsets`
- `progress-graph.tsx`: `placeTooltips`
- `graphs-view.tsx`: `aggregateHistory`
- `month-calendar.tsx`: `monthGrid`
- `replay-view.tsx`: `diff`, `toDraft`

Route files keep only their default export, because expo-router reads route-module exports. Their local helpers (`formatLastTracked`, `formatTitle`) are tested through the rendered screen. *Alternative:* testing tooltip placement or the reorder math only through rendered SVG and animated offsets. That is possible, but such tests are fragile and slow, and their failures are hard to read.

### D12. Known bugs are `test.failing` plus `guidelines/known bugs`
Jest 30's built-in `test.failing(name, fn)` passes while `fn` throws and fails once `fn` passes, which is exactly the flip the spec requires. Titles start with the id: `KB-2: clearing tips in Edit stores NULL (R-PLAN-MODIFY)`. Spec gaps use normal tests titled `SG-n: …`. The file `guidelines/known bugs` has no extension, like `fixme` and `future releases`. It has two sections, *Known bugs* and *Spec gaps*. Each entry gives the id, title, rule ids, symptom, a minimal reproduction, the code location and the test that pins it. The initial content, from the code reading done for this proposal:

**Known bugs (spec violations):**
- **KB-1 — empty exercise list accepted** (R-PLAN-VALIDATE). `validatePlanInput` never checks `exercises.length`. `createPlan({title, exercises: []})` stores a plan with no exercises, `modifyPlan` clones to an empty version, and tracking it starts a session with no exercises. Only `PlanForm` guards against it.
- **KB-2 — clearing tips in Edit is not saved** (R-PLAN-MODIFY "only tips changed", R-EDIT-1). `PlanForm` sends `tips: undefined` for blank tips (`ex.tips.trim() || undefined`). `resolveExerciseId` treats `undefined` as "not given" and keeps the old tips. The user clears the tips, saves, and the tips come back.
- **KB-3 — stale Resume card after deleting the in-progress session from the Day screen** (R-HOME-8, R-DAY-3/4, R-SES-DELETE). `confirmDelete` in `progress/day/[date].tsx` doesn't call the in-progress `refresh()`. The card stays until the tabs lose and regain focus. Tapping it then shows "No session in progress for this plan", and holding it then choosing Complete alerts "Session N does not exist". This becomes unreachable once `hide-in-progress-from-progress` removes in-progress sessions from the day list.
- **KB-4 — a timer that runs out while the app is in the background rings** (R-TRK-11, "finishes as done without ringing"). `useTrackingSession` only silences on leaving the foreground. Nothing checks for timers that expired in the background, so the next tick (in the background, or on return) moves the timer to `ringing` and vibrates.

**Spec gaps (current behaviour pinned):**
- **SG-1 — session day is the UTC date.** `started_at` is `toISOString()` (UTC) and R-SES-DAY takes its first 10 characters. The calendar's "today" and every displayed time are local, so in UTC+1/+2 a session started just after midnight is highlighted on the previous day.
- **SG-2 — exercises are matched by exact name across all chains.** Editing tips in one chain changes them for the same-named exercise in every chain. Renaming an exercise (including a change of case) starts a new identity, so its history restarts. Related to the existing `fixme` item about name matching.
- **SG-3 — the same exercise twice in one plan shares one identity.** Seeds, feedback prefill and graph history of both positions merge.
- **SG-4 — date and time strings follow the device locale.** The spec writes them day-first and 24 h (`"21 Oct"`, `"14:32"`). Other locales show other forms.
- **SG-5 — Complete returns to the previous screen, not always home** (R-TRK-14). Resumed from the Progress tab's Resume card, it goes back to Progress.
- **SG-6 — Replay save is not atomic** (R-SESS-4). Changes are written one call at a time outside a transaction. Validation runs first, but a later service error leaves earlier changes written.

Apply may add entries it finds while writing tests, using the same format and numbering.

### D13. In-flight changes
- **`hide-in-progress-from-progress`.** Tests of `getSessionDays`, `getDaySessions` and `getExerciseHistory`, the day screen's "In progress" card, and KB-3 are written against SPEC-LLM as it stands when they are written. If that change lands first, these tests follow its rules and KB-3 is dropped. If this change lands first, that change's apply updates them, and its spec deltas already describe the new expectations.
- **`add-debug-logging`.** D5 and D6 keep tests independent of the wrappers. When the logger exists, `test/setup` sets its level env var so test output stays quiet.
- **`close-view-chain-button`.** View-screen tests don't depend on header actions, so it can add its own tests.

### D14. Layout and naming
```
jest.config.js
test/
  setup/global-setup.js     TZ, LANG
  setup/after-env.ts        library jest setups, mocks, resetDb/afterEach checks, drainDialogs
  sqlite/expo-sqlite.ts     node:sqlite adapter (D2)
  db.ts                     resetDb, snapshotDb, expectRejectedUnchanged, failOn, recordWrites, sql()
  invariants.ts             assertDbConsistent, allowInconsistentDb
  factories.ts              planInput(), createChain(), trackSession(), at()
  random.ts                 seeded PRNG
  render.tsx                renderApp, dialog helpers (expectDialog, pressDialogButton, dismissDialog)
  mocks/                    slider, symbols, svg, volume-key, app-state
__tests__/
  db/        adapter-contract, client, repositories, schema
  services/  chain, workout-*, tracking-*, session-interactions, deletion-safety,
             atomicity, sanitization, random-sequences, spec-gaps
  utils/     array, date, weight, routes, tracking-timers
  hooks/     use-in-progress-session
  components/ dialog, plan-form, tracking-set-row, tracking-exercise, rest-timer, replay-view,
             graphs-view, progress-graph, month-calendar, month-year-picker, resume-card, presentational
  screens/   home, create, edit, view, tracking, progress-calendar, day, session-detail, navigation
```
`useTrackingSession` is tested through the tracking screen, because its focus and blur behaviour needs the router. Test titles carry rule ids, for example `R-PLAN-DEFERRED: stops at the first ancestor with a session`.

Dialogs: the dialog queue is module state, so `drainDialogs()` in `afterEach` renders a `DialogHost` and presses "Dismiss" until no `alert` role remains. It *fails the test* if an alert the test didn't consume was still showing. An unexpected error dialog therefore never passes silently.

### D15. Lint, typecheck and coverage
- `eslint.config.js` gets an override for `__tests__/**` and `test/**` with Jest globals.
- `tsconfig.json` keeps automatic `@types` inclusion, so `@types/jest` and the existing `@types/node` both apply. If the docs' `"types": ["jest"]` is adopted, it must also list `"node"`, so the app's typecheck doesn't change.
- Tests are typechecked by the existing `npx tsc --noEmit`.
- Coverage: `collectCoverageFrom: ["src/**/*.{ts,tsx}", "!src/**/*.web.*"]`. `coverageThreshold` applies to `src/db/`, `src/services/` and `src/utils/`, starting at 90 % lines and 85 % branches. After the suite is written, raise both to the measured value rounded down to the nearest 5. UI files have no threshold, since their coverage is reported only.

## Risks / Trade-offs

- **The adapter may diverge from native expo-sqlite.** → Both run the same SQLite engine family, and the SQL used (recursive CTE, `UNION`, `substr`, `MAX`) is long-stable. The adapter contract tests (D2) pin the binding and return-value semantics the services depend on. Native-only differences are listed in the adapter file's header.
- **`renderRouter` over the real `src/app` may be slow or brittle** (tab transitions, nested stacks). → The splash overlay is stubbed, fake timers are advanced past transitions in `renderApp`, and the inline-map fallback is ready (D9). Screen tests stay focused, and rule permutations are tested at the service level.
- **Library Jest setups move between versions** (Reanimated 4/worklets, gesture-handler 3, RNTL 14 query API). → Setup is verified against the installed packages' docs during the first apply tasks, before any test is written. The helpers hide the differences (for example, how SVG props are read).
- **Fake timers combined with async rendering can deadlock or leak.** → Advance only through `advanceTimersByTimeAsync` inside `act`. `afterEach` runs pending timers and restores real timers.
- **`test.failing` hides how a known bug fails.** → Each failing test asserts the *correct* behaviour precisely, with a single expectation where possible, so it can only flip when the bug is fixed.
- **Test-only exports widen the module surface (D11).** → They are limited to pure functions in `src/components/`, with no behaviour change, and listed in the proposal.
- **Locale through `LANG` may not reach Node's ICU** on every platform. → `global-setup` verifies it (`new Date(0).toLocaleDateString()` must be day-first) and fails fast with a clear message. The npm script can also set it inline.

## Migration Plan

Dev tooling only: no app data, build or runtime change. Rollback removes the dev dependencies, `jest.config.js`, `test/`, `__tests__/` and the `AGENTS.md` lines, and drops the `export` keywords from D11.
