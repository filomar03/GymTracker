# Tasks

Conventions for every group:
- Every test comes from an entry in `test-catalog.md`. Its title starts with the catalogue id, then the rule ids, or the `KB-n` / `SG-n` id it pins.
- DB and service tests are `async` and `await` every call (design D16). Screen assertions after an action use `findBy*` / `waitFor`.
- Rejections are asserted with `expectRejectedUnchanged`. The global `afterEach` consistency check, strict-bind check and `drainDialogs` must stay silent.
- A `KB-n` test is a `test.failing` that asserts the correct behaviour. Its `guidelines/known bugs` entry lands in the same task. A *probable* KB whose test passes on the first run becomes a normal test and moves to the device checklist (design D12).
- A task is done when its catalogue entries all have tests and the stated verification passes.

## 1. Tooling and conventions

- [x] 1.1 Install the test dependencies with `npx expo install jest-expo jest @types/jest @testing-library/react-native --dev`. Add the scripts `"test": "jest"`, `"test:watch": "jest --watch"` and `"test:coverage": "jest --coverage"`. Verify that `npx expo-doctor` reports no version mismatch for the new packages, and that `jest --version` is 30.x.
- [x] 1.2 Create `jest.config.js` per design D1/D15:
  - preset `jest-expo`
  - `globalSetup`
  - `setupFilesAfterEnv` → `test/setup/after-env.ts`
  - `moduleNameMapper` for `expo-sqlite` → `test/sqlite/expo-sqlite.ts`
  - roots `__tests__` and `src` (so coverage counts source files no test imports), with tests matched only under `__tests__`
  - coverage thresholds

  Create `test/setup/global-setup.js` (TZ, LANG and the locale guard) and `test/time.ts` (`at`, `withTimeZone`, `ZONES`, plus the guard that `TZ` changes the offset). Verify with a smoke test of H-06 and the TZ guard.
- [x] 1.3 In `test/setup/after-env.ts`, wire the official Jest setups of Reanimated 4 / worklets and gesture-handler 3, checked against the installed packages' docs. Add the native fakes from design D10 (`test/mocks/`). Verify with a smoke test that each mock imports, and that `captureVolumeDown` arms and disarms the fake.
- [x] 1.4 Add an override to `eslint.config.js` for `__tests__/**` and `test/**` with Jest globals. Verify that `npx expo lint` and `npx tsc --noEmit` both pass with the smoke tests present, and that the app's typecheck is unchanged.
- [x] 1.5 Create `guidelines/known bugs` from catalogue §9, in the format of design D12, including the retired ids. Add `__tests__/meta/known-bugs.test.ts` (H-10). Verify that it passes once every listed test exists. Until then, it checks only the entries whose tests have landed.
- [x] 1.6 Update `AGENTS.md`:
  - add `npm test` / `npm run test:coverage` to Commands
  - make the done gate "run lint, typecheck and `npm test`"
  - add one line each on the known-bugs convention, the test catalogue, and keeping tests out of `src/app/`

  Verify that the commands, run as written, succeed.

## 2. Database harness and DB-layer tests (catalogue §1, §2)

- [x] 2.1 Implement the strict `node:sqlite` adapter (design D2) and `__tests__/db/adapter-contract.test.ts` (DB-A01…A08). Check DB-A02 against the expo-sqlite source and correct the `run()` comment in `src/db/client.ts` if it is wrong; that is the only production comment change. Verify that the contract test and H-07 pass.
- [x] 2.2 Implement `test/db.ts`: `resetDb`, `snapshotDb`, `expectRejectedUnchanged` (accepting sync or async functions), `failOn`, `recordWrites`, `sql()` and `allowNaNBind`. Wire `resetDb`, `timerCache.clear()` and the `NaN`-bind reset into the global `beforeEach`. Verify H-01, H-03 and H-04.
- [x] 2.3 Implement `test/invariants.ts` with every named check of design D4, plus `allowInconsistentDb(...checks)`, and wire it into the global `afterEach`. Verify H-02 with one corrupt database per check.
- [x] 2.4 Implement `test/factories.ts` and `test/random.ts`. Verify H-08 and H-09.
- [x] 2.5 Write `__tests__/db/client.test.ts` (DB-C01…C07), `repositories.test.ts` (DB-R01…R09) and `schema.test.ts` (DB-S01…S07). Verify that all three files pass.
- [x] 2.6 Write `__tests__/db/async-contract.test.ts` (DB-X01…X06) per design D16. Verify that it passes against today's sync code, and that every test uses `Promise.all` over at least two operations.

## 3. Pure units (catalogue §5)

- [x] 3.1 Add `export` to the pure helpers listed in design D11. Change nothing else. Verify that `git diff` shows only the added `export` keywords and that lint and tsc pass.
- [x] 3.2 Write `__tests__/utils/{array,date,weight,routes}.test.ts` (U-01…U-08) and the range helpers of U-21. The `date` tests run the local-range cases under `withTimeZone` for Rome and Los Angeles. Verify that the files pass.
- [x] 3.3 Write `__tests__/utils/tracking-timers.test.ts` (U-09…U-12) and `chain-helpers.test.ts` (U-13). Verify that the files pass.
- [x] 3.4 Write `__tests__/components/helpers.test.ts` (U-14…U-18). Verify that the file passes.
- [x] 3.5 Write `__tests__/utils/graph-time.test.ts` (U-19, U-20) and `graph-axis.test.ts` (U-22). Verify that the files pass, and that U-19 fails when `CUT_FACTOR` is changed to 1, when the cut comparison `>` becomes `>=`, and when `cut` is ignored (a sanity check, run once by hand).

## 4. WorkoutService (catalogue §3.1–§3.5)

- [x] 4.1 Write `__tests__/services/workout-create.test.ts` (SV-01…SV-16). Add the KB-1, SG-3, SG-7 and SG-8 entries. Verify that the file and the meta test pass.
- [x] 4.2 Write `__tests__/services/workout-modify.test.ts` (SM-01…SM-12). Verify that the file passes.
- [x] 4.3 Write `__tests__/services/name-resolution.test.ts` (SN-01…SN-12). Add the SG-2 entry. Verify that the file and the meta test pass.
- [x] 4.4 Write `__tests__/services/workout-reactivate.test.ts` (SR-01…SR-08), the only file for R-PLAN-REACTIVATE service tests (design D13). Verify that the file passes.
- [x] 4.5 Write `__tests__/services/workout-reads.test.ts` (SQ-01…SQ-09). Verify that the file passes.

## 5. Deletion and chain attacks (catalogue §3.6, §3.7)

- [x] 5.1 Write `__tests__/services/deletion-safety.test.ts` (SD-01…SD-19). Add the SG-10 entry. Verify that the file and the meta test pass.
- [x] 5.2 Write `__tests__/services/chain-attacks.test.ts` (SC-01…SC-15). Each multi-step test calls `assertDbConsistent()` after every step. Verify that the file passes.

## 6. TrackingService (catalogue §3.8–§3.10)

- [x] 6.1 Write `__tests__/services/tracking-lifecycle.test.ts` (SS-01…SS-13). Add the KB-6 and KB-12 entries. Verify that the file and the meta test pass.
- [x] 6.2 Write `__tests__/services/tracking-history.test.ts` (SH-01…SH-22). Verify that the file passes.
- [x] 6.3 Write `__tests__/services/time-locality.test.ts` (ST-01…ST-18), using `describe.each(ZONES)` where the entry doesn't name a zone. Add the KB-14 entry. Verify that the file passes, and that it fails if `withTimeZone` is replaced by a no-op (a sanity check, run once by hand).

## 7. Integrity across operations (catalogue §3.11, §3.12)

- [x] 7.1 Write `__tests__/services/atomicity.test.ts` (SA-01, SA-02). Verify that the file passes.
- [x] 7.2 Write `__tests__/services/random-sequences.test.ts` (SA-03, design D8). Verify that it passes and runs in under 20 s locally, and that a deliberately broken invariant is reported with its seed and step.
- [x] 7.3 Write `__tests__/meta/layering.test.ts` (SL-01, SL-02) as a static import scan. Verify that it passes, and that it fails when a test file adds an `@/db` import under `src/components/`.

## 8. From UI to DB (catalogue §4)

- [x] 8.1 Implement `test/render.tsx`:
  - `renderApp(initialUrl)` (the fixture form loads `src/app`, so the inline-map fallback of design D9 was not needed)
  - `expectDialog`, `pressDialogButton` and `dismissDialog`
  - `drainDialogs`, wired into the global `afterEach`
  - `doubleTap` (design D18)
  - fake-timer helpers

  Verify H-05 and that `renderApp('/')` lands on `/workouts` showing "No plans yet.".
- [x] 8.2 Write `__tests__/boundary/plan-form-input.test.tsx` (B-01…B-08). Add the KB-2, KB-5 and SG-13 entries. Verify that the file and the meta test pass.
- [x] 8.3 Write `__tests__/boundary/weight-input.test.tsx` (B-09…B-12) and `replay-input.test.tsx` (B-13…B-16). Verify that both files pass.
- [x] 8.4 Write `__tests__/boundary/route-params.test.tsx` (B-17…B-21). Add the SG-9 and SG-11 entries. Verify that the file passes, and that removing `allowNaNBind()` from B-17 makes it fail on the strict-bind check.

## 9. Component tests (catalogue §6)

- [x] 9.1 Write `__tests__/components/dialog.test.tsx` (C-D01…C-D10). Verify that the file passes.
- [x] 9.2 Write `__tests__/components/plan-form.test.tsx` (C-F01…C-F06). Verify that the file passes.
- [x] 9.3 Write `__tests__/components/tracking-set-row.test.tsx` and `tracking-exercise.test.tsx` (C-S01…C-S05), and `rest-timer.test.tsx` (C-T01…C-T05). Verify that the files pass.
- [x] 9.4 Write `__tests__/components/replay-view.test.tsx` (C-R01…C-R06). Verify that the file passes.
- [x] 9.5 Write `__tests__/components/progress-graph.test.tsx` (C-G01…C-G13) and `graphs-view.test.tsx` (C-GV01…C-GV07, real services), against R-CMP-GRAPH-1..13 and R-SESS-3. Verify that both files pass, and that the cut tests (C-G11, C-GV06, C-GV07) fail when `layoutTimeline` is made to return no cuts, and when the cut line is drawn after the series (a sanity check, run once by hand).
- [x] 9.6 Write `__tests__/components/{swipe-pager,month-calendar,month-year-picker,resume-card,presentational,choice-chips}.test.tsx` (C-M01…C-M06). Verify that the files pass.

## 10. Screen tests (catalogue §7)

- [x] 10.1 Write `__tests__/screens/home.test.tsx` (UI-H01…UI-H12). Add the KB-9 entry. Verify that the file and the meta test pass.
- [x] 10.2 Write `__tests__/screens/create.test.tsx` (UI-C01…UI-C07) and `edit.test.tsx` (UI-E01…UI-E07). Add the KB-7 entry. Verify that both files and the meta test pass.
- [x] 10.3 Write `__tests__/screens/view.test.tsx` (UI-V01…UI-V06). Verify that the file passes.
- [x] 10.4 Write `__tests__/screens/tracking-values.test.tsx` (UI-T01…UI-T08). Verify that the file passes.
- [x] 10.5 Write `__tests__/screens/tracking-timers.test.tsx` (UI-TT01…UI-TT13). Add the KB-4, KB-8 and SG-14 entries. Verify that the file and the meta test pass.
- [x] 10.6 Write `__tests__/screens/progress.test.tsx` (UI-P01…UI-P08). Add the SG-15 entry. Verify that the file passes.
- [x] 10.7 Write `__tests__/screens/day.test.tsx` (UI-DY01…UI-DY09), following design D13 for R-DAY-5. Add the KB-10 entry. Verify that the file and the meta test pass.
- [x] 10.8 Write `__tests__/screens/session-detail.test.tsx` (UI-SD01…UI-SD11). Add the KB-11 and SG-6 entries. Verify that the file and the meta test pass.
- [x] 10.9 Write `__tests__/screens/navigation.test.tsx` (UI-N01…UI-N09). Verify that the file passes.

## 11. Integration checks

- [x] 11.1 Add `__tests__/meta/rule-coverage.test.ts` (H-11). It extracts every `R-DB-*`, `R-INV-*`, `R-PLAN-*` and `R-SES-*` id from `guidelines/SPEC-LLM-v2.md` §1–§2 and asserts that each appears in at least one test title. Verify that it passes, and that removing one id from a title makes it fail with that id.
- [x] 11.2 Add a meta check that every catalogue id in `test-catalog.md` (except the DV-* entries) appears in at least one test title, and that no test title uses an unknown catalogue id. Verify that it passes, and that deleting one test makes it fail naming that id.
- [x] 11.3 Run `npm run test:coverage` and raise the `src/db`, `src/services` and `src/utils` thresholds in `jest.config.js` to the measured line and branch values rounded down to the nearest 5 (design D15). Verify that `npm run test:coverage` passes with the new thresholds.
- [x] 11.4 Review `guidelines/known bugs` against catalogue §9:
  - every entry has rule ids, a symptom, a repro, a location and test paths
  - *probable* entries that didn't reproduce are moved to the device checklist (design D12)
  - the meta test passes

  Verify by reading the file against design D12.
- [x] 11.5 Final gate: run `npm test` three times in a row, then `npm run lint` and `npx tsc --noEmit`. Verify that all three test runs give identical results, with no flaky test and no open-handle warning, and that lint and typecheck are clean.
