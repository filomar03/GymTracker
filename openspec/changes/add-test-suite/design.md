# Design

## Context

See proposal.md (Why) for motivation, `specs/automated-testing/spec.md` for the requirements, and `test-catalog.md` for every test case. This section covers only the facts that shape the harness.

- **Data access is synchronous.** `src/db/client.ts` wraps the sync API of `expo-sqlite`: `openDatabaseSync`, `execSync`, `runSync` (for `lastInsertRowId`), `getAllSync`, `getFirstSync` and `withTransactionSync`.
  - `getDb()` caches one handle and runs `PRAGMA foreign_keys = ON; SCHEMA` only the first time.
  - `transaction()` joins an enclosing transaction through a module-level depth counter.
  - SPEC-LLM-v2 §3.6 lists an async service layer as a future item.
- **Services are the only DB users** (R-LAYER-1/2). Screens call them synchronously inside `attempt()`, which turns a thrown error into a dialog. Nearly every rule can therefore be tested at the service level against real SQL, and screen tests can check the database state left after a user action.
- **Some state lives at module level and outlives a render**: the dialog queue (`src/components/dialog.tsx`), the tracking `timerCache` (`src/utils/tracking-timers.ts`), and the client's cached handle and transaction depth.
- **Time and time zone.**
  - Instants are stored as UTC ISO text (`new Date().toISOString()`).
  - A session's day is the *local* calendar day of its start (R-DB-TIME, R-SES-DAY). `src/utils/date.ts` turns local days and months into UTC `[start, end)` ranges (`localDayRange`, `localMonthRange`), which are 23 h or 25 h long on DST days.
  - Timer deadlines use `Date.now()`, ticked every 250 ms.
  - Display strings use the device locale (`toLocale*String(undefined, …)`).
- **Native-only pieces**:
  - the community slider and `expo-symbols`
  - `react-native-svg`
  - Reanimated 4 with worklets, and gesture-handler 3 hook gestures (the plan-form drag, the swipe pager, the graph's plot-area pan)
  - `Vibration` and `AppState`
  - the local `modules/volume-key`: `requireOptionalNativeModule` returns null off-device, so `captureVolumeDown` already does nothing there.
- **Expo SDK 58**:
  - `jest-expo` requires Jest 30, and `expo-router/testing-library` requires `@testing-library/react-native` ≥ 14.
  - `renderRouter` and the `testRouter` methods are async (verified against docs.expo.dev for v58).
  - Test files must not live in `src/app/`.
  - The Expo docs recommend against snapshot tests.
- **No test tooling exists yet.** Node is 24, so `node:sqlite` (`DatabaseSync`) is available with no flag.

## Goals / Non-Goals

**Goals:**
- One harness for both kinds of test. Service tests and screen tests share the same real-SQL database and the same consistency checker, so every screen interaction can also be checked at the data level.
- Tests check outcomes (rows in the database, visible text, navigation), not calls. They keep working when `add-debug-logging` wraps the service functions, and when the service layer becomes async.
- Failures can be reproduced: a fixed locale, a controlled time zone, a fake clock and seeded randomness.
- Every test traces back to a catalogue entry that says why it exists.

**Non-Goals:**
- Testing native rendering, worklet execution, real gestures or animation frames. Their JavaScript callbacks and the pure math behind them are tested instead, and a manual device checklist (catalogue §8) covers the rest.
- Testing the web build (`*.web.ts` variants) or the Android `volume-key` Kotlin code.
- Mutation testing and performance benchmarks.

## Decisions

### D1. Runner: `jest-expo` preset on Jest 30
`jest-expo` uses the app's own Babel preset (React Compiler included) and ships React Native module mocks. It is the documented path for SDK 58. `jest.config.js` also sets Reanimated's own `resolver` (`react-native-reanimated/jest/resolver`), which its mock needs.

*Alternatives:* Vitest has no first-class React Native or Expo transform, and a bare `react-native` Jest preset misses the Expo module mocks.

Config goes in `jest.config.js`, not `package.json`, so it can carry comments, `globalSetup`, setup files and coverage settings. Install with `npx expo install jest-expo jest @types/jest @testing-library/react-native --dev`, which picks SDK-compatible versions.

### D2. SQLite: a strict `node:sqlite` adapter in place of `expo-sqlite`
`jest.config.js` maps `expo-sqlite` to `test/sqlite/expo-sqlite.ts`. Its `openDatabaseSync()` returns an object that implements exactly the methods `client.ts` uses, on top of `DatabaseSync(':memory:')`:
- `execSync(sql)` → `exec`
- `runSync(sql, params)` → `{ lastInsertRowId, changes }`. `lastInsertRowId` is the connection's last insert rowid, also after an UPDATE or DELETE, as in SQLite and expo-sqlite. Apply verifies this against the expo-sqlite source and corrects the "0 for non-INSERT" comment in `client.ts`.
- `getAllSync` → rows copied into plain objects (`node:sqlite` returns null-prototype objects, which break `toEqual`)
- `getFirstSync` → first row or `null`
- `withTransactionSync(fn)` → `BEGIN` / `COMMIT`, with `ROLLBACK` and rethrow on error, matching expo-sqlite.

`node:sqlite` errors are rethrown as errors of Jest's sandbox: they come from outside it, where `instanceof Error` is false, and `attempt` tells errors apart by exactly that. Foreign keys start off, as on a native connection (`node:sqlite` would default them on).

**Strict binding.** Before binding, the adapter checks every parameter:
- a string, a finite number or null passes
- `undefined`, `±Infinity`, a boolean or an object throws, naming the SQL and the parameter index
- `NaN` is bound as NULL, as expo-sqlite does, but is recorded. The global `afterEach` fails the test unless the test called `allowNaNBind()` (only the SG-11 characterization tests do)

This makes the SQL boundary the single place where anything the UI might send is caught, whatever path it took.

The real code in `client.ts` and `repositories.ts` therefore runs unmodified.

*Alternatives:*
- Mocking `@/db/client` with JavaScript arrays: it would not test the SQL, which holds the recursive chain CTE, ordering, unique indexes and foreign keys.
- `better-sqlite3`: a native build dependency the project doesn't need on Node ≥ 22.13.
- `sql.js`: initialises asynchronously and runs slower.

`__tests__/db/adapter-contract.test.ts` pins the semantics the services rely on (catalogue §2.1).

### D3. A fresh database per test without resetting modules
`getDb()` caches its handle, so the adapter returns one long-lived wrapper, and `test/db.ts#resetDb()` swaps the `DatabaseSync` inside it. Because `getDb()` migrates only once, `resetDb()` itself runs `PRAGMA foreign_keys = ON` plus the app's exported `SCHEMA`.

A global `beforeEach` (in `test/setup/after-env.ts`) does three things:
- calls `resetDb()`
- clears `timerCache` and the recorded `NaN` binds
- checks, through behaviour, that `transactionDepth` is back to 0: a fresh `transaction()` commits

*Alternative:* `jest.resetModules()` before each test. It would give rendered components a different dialog store and `timerCache` from the ones the test imports, and it is slow.

### D4. The consistency checker is SQL run in a global `afterEach`
`test/invariants.ts#assertDbConsistent()` runs a fixed list of named checks and reports every violation found, with row ids:
- `foreign-keys`: `PRAGMA foreign_key_check`
- `integrity`: `PRAGMA integrity_check`
- `R-INV-1`: duplicate `parent_id`
- `R-INV-2`: more than one active plan per chain, or an active plan that has a child
- `R-INV-3`: a hidden plan with no session and no child
- `R-INV-4`: more than one session with `ended_at` NULL
- `chain-acyclic`: every plan resolves to a chain that contains it
- `positions`: `WorkoutExercise.position` runs 1..n per plan
- `session-shape`: each `SessionExercise.wk_ex_id` belongs to the session's own `workout_id`, with one per plan exercise
- `set-indexes`: `SessionSet.set_idx` runs 1..sets per session exercise, with no duplicates (the schema has no unique index for this)
- `weights`: finite, ≥ 0 and equal to `round(w, 3)` (R-DB-WEIGHT)
- `reps`: integer ≥ 0
- `feedback`: NULL or non-blank
- `names`: titles and names non-blank and trimmed
- `ended-before-started`: `ended_at ≥ started_at`

It runs in a global `afterEach`, so every test is checked by default; multi-step tests also call it between steps.

`allowInconsistentDb(...checks)` opts a test out of the named checks only. Two kinds of test use it:
- tests that build a corrupt database on purpose, such as the cycle case of `getChainIds` (`chain-acyclic`, `R-INV-2`)
- tests that move the clock backwards before KB-12 is fixed (`ended-before-started`)

Opting out of everything is not possible.

### D5. "Nothing persisted" by snapshot, failures injected by trigger
- `snapshotDb()` reads all six tables ordered by id. `expectRejectedUnchanged(fn, message?)` takes a snapshot, expects `fn` to throw (optionally matching `message`), then expects an identical snapshot.
- `failOn(table, 'INSERT' | 'UPDATE' | 'DELETE', whenSql?)` creates a `TEMP TRIGGER … BEGIN SELECT RAISE(ABORT, 'injected'); END`. It makes the *n*-th write of a real operation fail inside the real transaction (catalogue SA-01).
- `failReads(pattern)` makes matching reads throw in the adapter, as a trigger cannot see a read (catalogue UI-H11).

*Alternative:* `jest.spyOn` on repository functions so that they throw. That is tied to the module structure, does not survive the logging wrappers or an async rewrite, and would not prove the SQL transaction rolls back.

### D6. Write auditing by trigger, not spies
`recordWrites()` installs TEMP triggers that log every INSERT, UPDATE and DELETE on the six tables into a temp `_audit` table (table, operation, row id, changed columns). Rules about which values get written are checked against it:
- R-SESS-4: only changed values are written.
- R-TRK-14: Complete writes no set values.
- R-TRK-5: a cascade writes only sets without history.
- R-TRK-13: an untouched prefill is not rewritten as a different value.

These tests stay independent of how services are wrapped or imported.

### D7. Time, time zone and locale
- `test/setup/global-setup.js` sets `TZ=UTC` and `LANG=en_GB.UTF-8` before the workers start, so `toLocale*String(undefined, …)` produces day-first, 24 h strings (`"21 Oct"`, `"14:32"`). ICU reads the locale once, at process start, so it checks the result in a fresh process and fails fast if ICU ignores `LANG`.
- `test/setup/environment.js` extends the preset's environment for what tests cannot do from inside Jest's sandbox. A run in band keeps the shell's locale, so it also pins `undefined` locales on the sandbox's `Date`.
- `test/time.ts#withTimeZone(tz, fn)` sets the real `process.env.TZ` through that environment (Jest gives tests a copy of `process`; Node re-reads the real one), runs `fn` and restores it. `describe.each(ZONES)` runs the locality tests (catalogue §3.10) over these zones:
  - `UTC`
  - `Europe/Rome` (DST)
  - `America/Los_Angeles` (negative offset)
  - `Asia/Kolkata` (+5:30)
  - `Asia/Kathmandu` (+5:45)
  - `Pacific/Kiritimati` (+14)

  A guard test checks that changing `TZ` really changes `getTimezoneOffset()`, so a platform that ignores it fails loudly instead of passing vacuously.
- DB tests use Jest modern fake timers. `test/factories.ts#at(iso)` calls `jest.setSystemTime`, so `started_at`, `ended_at`, MRU order and durations are exact. A clock moved backwards is just an earlier `at(...)`.
- Timer tests advance with `await act(() => jest.advanceTimersByTimeAsync(ms))`.
- History fixtures go through the real `startSession → updateSet → completeSession` path at chosen instants (`trackSession(planId, { at, sets, feedback, end })`). Rows are never inserted by hand, so seeds and feedback are produced exactly as in the app.
- Two sessions in one test always get distinct instants: timer keys and graph points are keyed by start time.

### D8. Randomized sequences: a built-in seeded PRNG, no `fast-check`
`test/random.ts` implements mulberry32. `__tests__/services/random-sequences.test.ts` draws weighted operations:
- create (valid and invalid input)
- modify (clone, title-only, tips-only)
- delete and reactivate
- start, updateSet (valid and invalid), setFeedback, complete and deleteSession
- runDeferredHardDelete
- a forward clock advance
- one time-zone switch per run

Ids are drawn from existing plans and sessions, archived ones, and bogus ids.
- After each step, the test runs `assertDbConsistent()`.
- If the step threw, it also checks that the snapshot is unchanged.
- A failure message names the seed, the step index and the operation.

The default run is 6 seeds × 250 steps, and `TEST_SEEDS=…` runs other seeds locally. Backward clock moves join the mix once KB-12 is fixed.

*Alternative:* `fast-check` would add a dependency for shrinking, which a 250-step operation log does not need.

### D9. Screens render through the real router and layouts
`test/render.tsx#renderApp(initialUrl)` calls `renderRouter` on the real `src/app` directory (the fixture-path form). The real root layout (`DialogHost`), the tabs layout (`InProgressSessionProvider`, `ResumeTabBar`) and the nested stacks are therefore mounted.
- Navigation is asserted with `toHavePathname` and `toHaveSearchParams`, and pushed and popped with an awaited `testRouter`.
- The fixture form loads `src/app` under Jest, so the inline-map fallback considered here was not needed.
- Leaf components are rendered directly with `render`.
- Queries prefer `getByRole`, `getByLabelText` and `getByText`, using the `accessibilityLabel`s the code already exposes. After an action, assertions use `findBy*` / `waitFor` rather than an immediate `getBy*`, so they keep working once service calls are async.

### D10. Native fakes in `test/mocks/`, all controllable
- **`@react-native-community/slider`**: a host View with `accessibilityRole="adjustable"` that carries `minimumValue`, `maximumValue`, `value` and `step`. Tests fire `slidingComplete` and `valueChange`.
- **`expo-symbols`**: `SymbolView` becomes a plain View.
- **`react-native-svg`**: `jest-expo` has no mock, so each element becomes a host component that keeps its props, so `strokeDasharray`, `r` and `fill` can be read. `Text` is the host `RCTText`, because the renderer lets only text hosts hold strings.
- **`@/modules/volume-key`**: `captureVolumeDown` records the armed callback. `pressVolumeDown()` fires it, and `isVolumeArmed()` reports whether it is armed.
- **`Vibration`**: `jest.spyOn(Vibration, 'vibrate' | 'cancel')`.
- **`AppState`**: a fake `addEventListener` that records listeners, plus `setAppState('background' | 'inactive' | 'active')`.
- **`expo-splash-screen` and `AnimatedSplashOverlay`**: no-ops, because the overlay would sit over every screen.
- **Reanimated, worklets and gesture-handler**: their official Jest setups, checked against the installed versions' docs at apply time.

Gestures are driven through JavaScript callbacks:
- the plan-form drag: `ExerciseRow`'s `onDragStart` / `onDragMove` / `onDragEnd` plus `onLayout` heights (a pass-through mock of the row captures its props)
- the swipe pager: its `onIndexChange`, through the gesture's real callbacks, captured from `usePanGesture`
- the graph's plot-area tap and drag: the press handler on the rendered plot area, and gesture-handler 3's `createGestureController` on its detector's JS callbacks

The worklet bodies are not tested (Non-Goals).

### D11. Test-only exports for pure helpers in components, never in route files
These module-private pure functions gain `export` with no other change:
- `plan-form.tsx`: `slotTops`, `listHeight`, `measuredHeights`, `reorderOffsets`
- `progress-graph.tsx`: `placeTooltips`
- `graphs-view.tsx`: `aggregateHistory`
- `month-calendar.tsx`: `monthGrid`
- `replay-view.tsx`: `diff`, `toDraft`

The `refactor-separation-of-concerns` change later moved all of these except `monthGrid` to `src/utils`, where they are ordinary exports: `reorder.ts`, `graph-layout.ts`, `graph-points.ts` and `replay-draft.ts`.

The graph's nearest-session selection, red-point lift, cut lines, selected date and dense mode are inline in the component today. They are tested through rendered labels and props (catalogue C-G01–C-G13), not extracted. The time layout (`layoutTimeline`, `nearestIndex`) and the weight axis (`weightAxis`) are already exported pure modules, so their rules, the cut rule above all, are tested as units (U-19, U-20, U-22) and the component tests only check that the rendered graph uses them.

Route files keep only their default export, because expo-router reads route-module exports. Their local helpers (`formatLastTracked`, `formatTitle`) are tested through the rendered screen.

*Alternative:* testing tooltip placement or the reorder math only through rendered SVG and animated offsets. That is possible, but such tests are fragile and slow, and their failures are hard to read.

### D12. Known bugs are `test.failing` plus `guidelines/known bugs`
Jest 30's built-in `test.failing(name, fn)` passes while `fn` throws and fails once `fn` passes, which is exactly the flip the spec requires. Titles start with the catalogue id and the KB id, for example `UI-E05 KB-2: clearing tips in Edit stores NULL (R-PLAN-MODIFY)`. Spec gaps use normal tests titled the same way with their `SG-n`.

The file `guidelines/known bugs` has no extension, like `fixme` and `future releases`.
- It has two sections, *Known bugs* and *Spec gaps*, seeded from catalogue §9.
- Each entry gives the id, title, rule ids, symptom, a minimal reproduction, the code location and the tests that pin it.
- Retired ids (KB-3, KB-13, SG-1, SG-5, SG-12) are listed with the reason and no test.

Entries marked *probable* (KB-7, -8, -9, -10, -16) come from reading the code; KB-13 was one too, and is retired because it did not reproduce. If their `test.failing` passes on the first run, the bug isn't real under Jest: the test becomes a normal test, and the entry moves to the device checklist (catalogue DV-07) until checked by hand.

Apply may add entries it finds while writing tests, using the same format and the next free number.

### D13. Related changes
- **`enforce-nonempty-plan-in-service`** fixes KB-1. Whichever change lands second turns SV-05 and SM-11 into normal tests and drops KB-1 from the register; B-08's wording follows the service message.
- **`day-screen-replace-and-pop-on-blur`** implements R-DAY-5 (already in SPEC-LLM-v2 §4.7). UI-DY03–05 test it. If the suite lands first, those tests fail until that change is applied, so they start as `test.failing` with a pointer to the change, not a KB id.
- **`add-debug-logging`.** D5 and D6 keep tests independent of the wrappers. When the logger exists, `test/setup` sets its level env var so test output stays quiet.
- **Simplified reactivation** (in `guidelines/fixme`). All R-PLAN-REACTIVATE service tests live in `__tests__/services/workout-reactivate.test.ts`, and UI-V03/V04 are the only screen tests that depend on it.

### D14. Layout and naming
```
jest.config.js
test/
  setup/global-setup.js     TZ, LANG, locale guard
  setup/environment.js      the real TZ, and the locale of a run in band
  setup/locale.js           the locale probe
  setup/after-env.ts        library jest setups, mocks, resetDb, afterEach checks, drainDialogs
  sqlite/expo-sqlite.ts     strict node:sqlite adapter (D2)
  db.ts                     resetDb, snapshotDb, expectRejectedUnchanged, failOn, recordWrites, sql(), allowNaNBind
  invariants.ts             assertDbConsistent, allowInconsistentDb(...checks)
  time.ts                   at(), withTimeZone(), ZONES
  factories.ts              planInput(), createChain(), trackSession()
  random.ts                 seeded PRNG
  render.tsx                renderApp, dialog helpers, doubleTap()
  graph.tsx                 reading and driving rendered graphs
  meta.ts                   static reads of the suite and its registers
  mocks/                    slider, symbols, svg, volume-key, app-state
__tests__/
  meta/        harness, known-bugs, rule-coverage, catalogue, layering (SL-01/02)
  db/          adapter-contract, client, repositories, schema, async-contract
  services/    workout-create, workout-modify, name-resolution, workout-reactivate, workout-reads,
               deletion-safety, chain-attacks, tracking-lifecycle, tracking-history,
               time-locality, atomicity, random-sequences
  boundary/    plan-form-input, weight-input, replay-input, route-params
  utils/       array, date, weight, routes, tracking-timers, chain-helpers
  components/  helpers, dialog, plan-form, tracking-set-row, tracking-exercise, rest-timer,
               replay-view, progress-graph, graphs-view, swipe-pager, month-calendar,
               month-year-picker, resume-card, presentational, choice-chips
  screens/     home, create, edit, view, tracking-values, tracking-timers, progress, day,
               session-detail, navigation
```
`useTrackingSession` and `useInProgressSession` are tested through the screens, because their focus and blur behaviour needs the router. Test titles start with the catalogue id, then the rule ids, for example `SD-05 R-PLAN-DEFERRED: stops at the first ancestor with a session`.

Dialogs: the dialog queue is module state, so `drainDialogs()` in `afterEach` renders a `DialogHost` and presses "Dismiss" until no `alert` role remains. It *fails the test* if an alert the test didn't consume was still showing, so an unexpected error dialog never passes silently.

### D15. Lint, typecheck and coverage
- `eslint.config.js` gets an override for `__tests__/**` and `test/**` with Jest globals. A bare `npx expo lint` only reads its default directories, so `npm run lint` names `src`, `__tests__` and `test`.
- `tsconfig.json` lists `"types": ["jest", "node"]`: TypeScript 6 no longer includes `@types` automatically.
- Tests are typechecked by the existing `npx tsc --noEmit`.
- Coverage: `collectCoverageFrom: ["src/**/*.{ts,tsx}", "!src/**/*.web.*"]`. `coverageThreshold` applies to `src/db/`, `src/services/` and `src/utils/`, starting at 90 % lines and 85 % branches. After the suite is written, both are raised to the measured value rounded down to the nearest 5. UI files have no threshold; their coverage is only reported. `roots` includes `src`, or a source file no test imports would be invisible to the thresholds.

### D16. Async-ready data tests
The service layer will become async. The tests are written so that the rewrite changes the code under test, not the tests:
- Every DB and service test is an `async` function that `await`s each call. `await` of a plain value works today.
- `expectRejectedUnchanged` accepts a function returning a value or a Promise.
- `__tests__/db/async-contract.test.ts` (catalogue §2.5) issues operations through `Promise.all` and asserts the invariants that interleaving could break:
  - one in-progress session
  - one child per plan
  - a failing transaction never takes an unrelated operation's writes with it
  - `foreign_keys = 1` on every connection

  Today these pass trivially, because sync calls cannot interleave. After the rewrite they are the regression guard, and in particular they catch the module-level `transactionDepth` letting an unrelated call join someone else's transaction.
- Screen assertions after an action use `findBy*` / `waitFor` (D9).

*Alternative:* write sync tests now and convert them later. That means rewriting several hundred tests in the same change that rewrites the code they should be guarding.

### D17. The test catalogue is the source of test cases
`test-catalog.md` lists every case with an id, rule ids, a description and the reason it exists. `tasks.md` implements it section by section, and test titles start with the catalogue id.
- On archive, the catalogue moves to `guidelines/test catalog` (no extension, like the other guidelines files), so it stays next to `known bugs`.
- New tests added later get a catalogue entry in the same change.

### D18. Rapid repeated input
`test/render.tsx#doubleTap(element)` fires two `press` events inside one `act()`, with no timer advance between them. That is the closest Jest gets to a real double tap landing before a navigation transition unmounts the screen. KB-7, -8 and -9 use it; DV-07 confirms them on a device.

## Risks / Trade-offs

- **The adapter may diverge from native expo-sqlite.** → Both use the SQLite engine, and the SQL used (recursive CTE, `UNION`, `substr`, `MAX`) has been stable for a long time. The adapter contract tests (catalogue §2.1) pin the binding and return-value semantics the services depend on. Native-only differences are listed in the adapter file's header.
- **Strict binding may flag legitimate code paths.** → Only `NaN` is soft, behind `allowNaNBind()`. Any other hit is either a real bug or an adapter mistake, and both should be seen.
- **`renderRouter` over the real `src/app` may be slow or brittle** (tab transitions, nested stacks, the day screen's blur pop). → The splash overlay is stubbed, fake timers are advanced past transitions in `renderApp`, and the inline-map fallback is ready (D9). Screen tests stay focused, and rule permutations are tested at the service level.
- **Library Jest setups move between versions** (Reanimated 4/worklets, gesture-handler 3, RNTL 14 query API). → Setup is verified against the installed packages' docs during the first apply tasks, before any test is written. The helpers hide the differences.
- **Fake timers combined with async rendering can deadlock or leak.** → Advance only through `advanceTimersByTimeAsync` inside `act`. `afterEach` runs pending timers and restores real timers.
- **`TZ` switching inside a worker may not reach ICU on every platform.** → `withTimeZone` asserts the offset actually changed, and global setup verifies the locale.
- **`test.failing` hides how a known bug fails.** → Each failing test asserts the *correct* behaviour precisely, with a single expectation where possible, so it can only flip when the bug is fixed.
- ***Probable* KBs may not reproduce under Jest.** → D12 turns them into normal tests plus a device check instead of leaving false entries.
- **Test-only exports widen the module surface (D11).** → They are limited to pure functions in `src/components/`, with no behaviour change, and listed in the proposal.

## Migration Plan

Dev tooling only: no app data, build or runtime change. Rollback removes:
- the dev dependencies
- `jest.config.js`, `test/` and `__tests__/`
- `guidelines/known bugs` and the catalogue
- the `AGENTS.md` lines
- the `export` keywords from D11
