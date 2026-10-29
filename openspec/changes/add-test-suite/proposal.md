# Proposal

## Why

GymTracker has no automated tests: no runner, no test files, nothing between a code change and a broken database on the phone. The riskiest code is the rules that keep the data consistent: version chains (R-PLAN-*), deletion soft vs hard (R-PLAN-DELETE, R-PLAN-DEFERRED, R-INV-3), the single in-progress session (R-INV-4, R-SES-*) and the tracking screen's timers and cascades (R-TRK-*). Today that code is checked only by hand. Reading the code for this proposal already turned up four places where it breaks SPEC-LLM. A test suite should catch problems like these before they reach the device.

## What Changes

- Add a headless Jest test suite (`jest-expo` preset, `@testing-library/react-native` v14, `expo-router/testing-library`) with `npm test` and `npm run test:coverage` scripts. It needs no device, emulator or network.
- Run every service and screen test against a **real SQLite database**: `expo-sqlite` is swapped for a thin adapter over Node's built-in `node:sqlite`. Each test gets a fresh database built from the app's own `SCHEMA` with foreign keys on, so the real SQL is exercised (recursive chain CTE, unique indexes, foreign keys).
- Add a shared **consistency checker**. It runs after every mutating test and checks R-INV-1…4, foreign keys, contiguous positions and set indexes, the stored precision and range of weights and reps, NULL-not-blank feedback, and that session rows match their plan version.
- Add service tests in five areas:
  - **current-session interactions**: start, resume, record, complete, discard, plus editing, deleting or reactivating a plan while its session is in progress.
  - **plan edits**: validation, title-only and tips-only edits, modify-as-clone, exercise identity matched by name.
  - **chain manipulation**: chain walking, corrupt cycles, reactivation with and without a child, history and seeds across versions but never across chains.
  - **deletion safety**: hide when the plan has sessions, hard-delete otherwise, the deferred upward walk and where it stops, session deletes that cascade without leaving orphans.
  - **DB consistency**: a rejected call persists nothing, a failure injected mid-transaction rolls everything back, a seeded random sequence of operations keeps every invariant, input sanitization, and parameterized SQL.
- Add **UI tests** for every built screen (home, create, edit, view, tracking, progress calendar, day, session detail, the shared Resume card) and for the interactive components (dialog host, plan form and reorder, set row, rest timer, replay editor, graphs and tooltips, calendar, month picker). These tests render through Expo Router with the real services. They act on elements found by accessibility label or text. Fake timers and fakes of `AppState`, vibration and volume-down drive the rest timers. No snapshot tests.
- **Known bugs**: a test that fails because the code breaks the spec is marked `test.failing`. It is linked to an entry in a new file, `guidelines/known bugs`, so the suite stays green and the test flips once the bug is fixed. The four violations found so far:
  - KB-1: the service accepts an empty exercise list (R-PLAN-VALIDATE).
  - KB-2: clearing an exercise's tips in Edit is never saved (R-PLAN-MODIFY, R-EDIT-1).
  - KB-3: deleting the in-progress session from the Day screen leaves a stale Resume card (R-HOME-8, R-DAY-3).
  - KB-4: a rest timer that runs out while the app is in the background rings, when it should finish silently (R-TRK-11).

  The file also lists spec gaps: behaviour that matches the spec as written but looks wrong, such as using the UTC day for sessions and matching exercises by name across chains. Each gap gets a characterization test.
- Make `npm test` part of the "before declaring done" gate in `AGENTS.md`, alongside lint and typecheck.
- No product behaviour changes. Production code changes only by adding `export` to a few pure helpers inside `src/components/` so they can be unit-tested. Route files are not touched. Bugs are not fixed in this change, and `SPEC-LLM.md` and `SPEC.md` are unchanged.

## Capabilities

### New Capabilities
- `automated-testing`: the project's verification contract: how the suite runs (headless, deterministic, real SQLite), what it must cover (data invariants, atomicity, deletion safety, session interactions, UI screens and interactions), and how known spec violations are tracked (`test.failing` + `guidelines/known bugs`).

### Modified Capabilities

## Impact

- **New dev dependencies** (through `npx expo install … --dev`): `jest-expo`, `jest` (30, required by SDK 58), `@types/jest`, `@testing-library/react-native` (≥ 14). No SQLite package is added; `node:sqlite` needs Node ≥ 22.13 (the local Node is 24).
- **New files**: `jest.config.js`; `test/` (setup, SQLite adapter, DB helpers, consistency checker, factories, render helpers, native-module fakes); `__tests__/` (db, services, utils, hooks, components, screens); `guidelines/known bugs`.
- **Edited files**:
  - `package.json`: scripts and dev dependencies.
  - `eslint.config.js`: Jest globals for test files.
  - `AGENTS.md`: the test command and the done gate.
  - Pure helpers in `src/components/{plan-form,progress-graph,graphs-view,month-calendar,replay-view}.tsx` gain an `export`.
- **In-flight changes**:
  - `hide-in-progress-from-progress` changes what `getSessionDays`, `getDaySessions` and `getExerciseHistory` return, and makes KB-3 unreachable. Whichever change lands second updates the affected tests.
  - `add-debug-logging` wraps service functions, so tests check outcomes in the database instead of spying on service functions.
- **Out of scope**: device E2E tests (Maestro), CI setup, fixing the known bugs, and tests of native gesture worklets and animations (only their JavaScript callbacks and the math behind them are tested).
