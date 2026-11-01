# Proposal

## Why

GymTracker has no automated tests: no runner, no test files, nothing between a code change and a broken database on the phone. The riskiest code holds the rules that keep the data consistent:
- version chains (R-PLAN-*)
- soft vs hard deletion (R-PLAN-DELETE, R-PLAN-DEFERRED, R-INV-3)
- the single in-progress session (R-INV-4, R-SES-*)
- local-day grouping of UTC instants (R-DB-TIME, R-SES-DAY)
- the tracking screen's timers and cascades (R-TRK-*)

Today all of it is checked only by hand. Reading the code for this proposal turned up more than a dozen places where it breaks `guidelines/SPEC-LLM-v2.md` or behaves surprisingly. The service layer is also due to become asynchronous (SPEC-LLM-v2 §3.6), and that rewrite needs a safety net that already pins today's behaviour.

## What Changes

- Add a headless Jest test suite (`jest-expo` preset, `@testing-library/react-native` v14, `expo-router/testing-library`) with `npm test` and `npm run test:coverage` scripts. It needs no device, emulator or network.
- Run every service and screen test against a **real SQLite database**: `expo-sqlite` is swapped for a thin adapter over Node's built-in `node:sqlite`. Each test gets a fresh database built from the app's own `SCHEMA` with foreign keys on. The adapter runs in **strict-bind** mode: binding `undefined`, a non-finite number, a boolean or an object throws, and a `NaN` bind fails the test unless allowed. That makes the SQL boundary a guard against anything the UI might send.
- Add a shared **consistency checker**. It runs after every mutating test and checks:
  - R-INV-1…4 and foreign keys
  - contiguous positions and set indexes
  - stored weight precision and range (R-DB-WEIGHT) and rep values
  - feedback is NULL rather than blank
  - session rows match their plan version
  - a session never ends before it starts
- **`test-catalog.md`** lists every test case in plain language with the reason it exists. It covers:
  - the DB layer, including **async-readiness** tests that pin the guarantees an async rewrite could break (concurrent starts, concurrent edits, transactions that don't join one another)
  - the service layer: validation, modify, name resolution, reactivation, reads, soft vs hard deletion, attacks on the plan chain while a session is in progress, the session lifecycle, data from previous sessions, local time across time zones and DST, atomicity, randomized sequences and layering
  - the **boundary from UI to DB**: form numbers, typed weights, Replay edits and route parameters
  - pure units and components
  - every screen, including interaction, the refresh triggers after data changes, and rapid double-taps

  `tasks.md` implements the catalogue section by section.
- **UI tests** render through Expo Router with the real services. They act on elements found by accessibility label or text, and assert visible results, navigation and database state. Fake timers, plus fakes of `AppState`, vibration and volume-down, drive the rest timers. No snapshot tests.
- **Known bugs**: a test that fails because the code breaks the spec is marked `test.failing`. It is linked to an entry in a new file, `guidelines/known bugs`, so the suite stays green and the test flips once the bug is fixed. Entries marked *probable* were found by reading the code; if their test passes on the first run, they become normal tests. The current register (catalogue §9):
  - KB-1: an empty exercise list is accepted. The fix belongs to `enforce-nonempty-plan-in-service`.
  - KB-2: clearing tips in Edit is not saved.
  - KB-3: retired.
  - KB-4: a timer that expires in the background rings.
  - KB-5: an empty rest field is saved as 0 s.
  - KB-6: a huge weight is stored as `Infinity`.
  - KB-7, KB-8, KB-9: double-taps on Save, Complete and a plan card (probable).
  - KB-10: a deep link to a one-session day replaces the tabs (probable).
  - KB-11: the session detail opens an in-progress session by deep link.
  - KB-12: `ended_at` can precede `started_at` after the clock moves back.
  - KB-13: retired, did not reproduce under Jest; DV-07 checks it on a device.
  - KB-14: the December 9999 query is empty.
  - KB-15: reactivating on a corrupt chain binds `undefined` (found while writing SR-06).
  - KB-16: a second quick press on a dialog button acts on the next dialog (probable, found while writing C-D10).

  Spec gaps (SG-2…SG-15) are pinned by characterization tests. SG-1 and SG-5 are retired: the spec and code now agree on them. SG-12 is retired too: SQLite's REAL affinity turns a `-0` weight into 0.
- Make `npm test` part of the "before declaring done" gate in `AGENTS.md`, alongside lint and typecheck.
- No product behaviour changes. Production code changes only by adding `export` to a few pure helpers inside `src/components/`. Route files are not touched. Bugs are not fixed here, and `SPEC-LLM-v2.md` is unchanged.

## Capabilities

### New Capabilities
- `automated-testing`: the project's verification contract:
  - how the suite runs: headless, deterministic, real SQLite, strict binding
  - what it must cover: data invariants, atomicity, deletion safety, session interactions, time-zone locality, the UI-to-DB boundary, async-readiness, screens and interactions
  - how spec violations and spec gaps are tracked: `test.failing` plus `guidelines/known bugs`

### Modified Capabilities

## Impact

- **New dev dependencies** (installed with `npx expo install … --dev`): `jest-expo`, `jest` (30, required by SDK 58), `@types/jest` and `@testing-library/react-native` (≥ 14). No SQLite package is added; `node:sqlite` needs Node ≥ 22.13 (the local Node is 24).
- **New files**:
  - `jest.config.js`
  - `test/`: setup, the SQLite adapter, DB helpers, the consistency checker, factories, render helpers and native-module fakes
  - `__tests__/`: db, services, boundary, utils, components, screens and meta
  - `guidelines/known bugs`
- **Edited files**:
  - `package.json`: scripts and dev dependencies.
  - `eslint.config.js`: Jest globals for test files.
  - `tsconfig.json`: `"types": ["jest", "node"]`, as TypeScript 6 no longer includes `@types` automatically.
  - `.gitignore`: the coverage reports.
  - `AGENTS.md`: the test command and the done gate.
  - Pure helpers in `src/components/{plan-form,progress-graph,graphs-view,month-calendar,replay-view}.tsx` gain an `export` (all but `monthGrid` since moved to `src/utils` by `refactor-separation-of-concerns`).
- **Related changes**:
  - `enforce-nonempty-plan-in-service` fixes KB-1. Whichever change lands second turns the KB-1 `test.failing` tests into normal tests and removes the register entry.
  - `day-screen-replace-and-pop-on-blur` defines R-DAY-5, which UI-DY03–05 test. If the suite lands first, those tests are written against SPEC-LLM-v2 §4.7 as it stands, which already states R-DAY-5.
  - `add-debug-logging` wraps service functions, so tests check outcomes in the database instead of spying on service functions.
  - A planned simplification of reactivation (`guidelines/fixme`) will rewrite the R-PLAN-REACTIVATE tests. They are kept in one file for that reason.
- **Out of scope**:
  - device E2E tests (Maestro) and CI setup
  - fixing the known bugs
  - tests of native gesture worklets and animations: only their JavaScript callbacks and the math behind them are tested, and the remaining checks are a manual device checklist (catalogue §8)
