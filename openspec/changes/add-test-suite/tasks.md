# Tasks

Conventions for every group:
- Test titles start with the rule ids they cover (`R-…`), or with a `KB-n` / `SG-n` id.
- Rejections are asserted with `expectRejectedUnchanged`, and the global `afterEach` consistency check must stay silent.
- A `KB-n` test is a `test.failing` that asserts the correct behaviour. Its `guidelines/known bugs` entry lands in the same task.

## 1. Tooling and conventions

- [ ] 1.1 Install the test dependencies with `npx expo install jest-expo jest @types/jest @testing-library/react-native --dev`. Add the scripts `"test": "jest"`, `"test:watch": "jest --watch"` and `"test:coverage": "jest --coverage"`. Verify that `npx expo-doctor` reports no version mismatch for the new packages, and that `jest --version` is 30.x.
- [ ] 1.2 Create `jest.config.js` (preset `jest-expo`, `globalSetup`, `setupFilesAfterEnv` → `test/setup/after-env.ts`, `moduleNameMapper` for `expo-sqlite` → `test/sqlite/expo-sqlite.ts`, roots `__tests__`, and `collectCoverageFrom` with initial thresholds per design D15). Create `test/setup/global-setup.js`: it sets `TZ=UTC` and `LANG=en_GB.UTF-8` and fails fast unless `new Date(Date.UTC(2026,9,21,14,32)).toLocaleDateString(undefined,{day:"numeric",month:"short"})` is `"21 Oct"`. Verify with a smoke test that asserts the TZ and the locale strings.
- [ ] 1.3 In `test/setup/after-env.ts`, wire the official Jest setups of Reanimated 4 / worklets and gesture-handler 3, checked against the installed packages' docs. Add the native fakes from design D10 (`test/mocks/`): slider, symbols, svg (only if `jest-expo` doesn't mock it), volume-key with `pressVolumeDown` / `isVolumeArmed`, the AppState fake with `setAppState`, and a splash no-op. Verify with a smoke test that each mock imports, and that `captureVolumeDown` arms and disarms the fake.
- [ ] 1.4 Add an override to `eslint.config.js` for `__tests__/**` and `test/**` with Jest globals. Verify that `npx expo lint` and `npx tsc --noEmit` both pass with the smoke tests present, and that the app's typecheck is unchanged (design D15: no `types` restriction, or `["jest","node"]`).
- [ ] 1.5 Create `guidelines/known bugs` with the format from design D12: an intro, then a *Known bugs* and a *Spec gaps* section. Each entry gives id, title, rules, symptom, repro, location and test. Add `__tests__/meta/known-bugs.test.ts`. It parses the file and the test titles, and asserts that every `KB-n` has exactly one entry and at least one `test.failing`, and every `SG-n` has an entry and at least one test. Verify that it passes on the empty file.
- [ ] 1.6 Update `AGENTS.md`. Add `npm test` / `npm run test:coverage` to Commands. Change the done gate to "run lint, typecheck and `npm test`". Add one line on the known-bugs convention (`test.failing` + `guidelines/known bugs`) and on keeping tests out of `src/app/`. Verify that the commands, run as written, succeed.

## 2. Database harness and data-layer tests

- [ ] 2.1 Implement the `node:sqlite` adapter (design D2) and `__tests__/db/adapter-contract.test.ts`. It covers: `runSync` returns `lastInsertRowId`; `getFirstSync` returns `null` on no row; rows are plain objects; NaN binds as NULL; REAL round-trips; `withTransactionSync` commits, rolls back on throw and rethrows. Verify that the contract test passes.
- [ ] 2.2 Implement `test/db.ts` with `resetDb` (swaps the handle and applies `PRAGMA foreign_keys = ON` plus `SCHEMA`), `snapshotDb`, `expectRejectedUnchanged`, `failOn`, `recordWrites` / `writes()` and `sql()`. Wire `resetDb` and `timerCache.clear()` into the global `beforeEach`. Verify with self-tests: two consecutive tests both see empty tables; `failOn('SessionSet','INSERT','NEW.set_idx = 2')` aborts the second insert only; `recordWrites` logs table, op, id and changed columns.
- [ ] 2.3 Implement `test/invariants.ts#assertDbConsistent` with every check in design D4, plus `allowInconsistentDb()`, and wire the check into the global `afterEach`. Verify with self-tests that build one corrupt database per check and confirm the checker names it:
  - duplicate parent (this needs the index dropped in a temp db)
  - two active plans in one chain
  - an active non-tail plan
  - a hidden orphan (R-INV-3)
  - two in-progress sessions
  - a cycle
  - a position gap
  - a set_idx gap or duplicate
  - a `wk_ex_id` from another plan version
  - an unrounded or negative weight
  - fractional reps
  - blank feedback
  - an untrimmed title
  - `ended_at < started_at`
  - a foreign-key violation
- [ ] 2.4 Implement `test/factories.ts`: `at(iso)`, `planInput(overrides)`, `createChain(versions)` (creates and then modifies, so it builds an n-version chain) and `trackSession(planId, {at, end, sets, feedback})` through the real services. Add `test/random.ts` (mulberry32). Verify with tests that `createChain(3)` yields a 3-version chain with only the tail active, that `trackSession` produces exactly the given stored values and timestamps, and that the PRNG is deterministic per seed.
- [ ] 2.5 Write `__tests__/db/client.test.ts`:
  - `getDb()` opens and migrates once and enables foreign keys.
  - `run` returns the insert id and 0 for non-inserts.
  - `get` returns `null` on no row.
  - `transaction` commits and returns the callback's value.
  - A throw rolls back every statement and rethrows.
  - A nested `transaction` joins the outer one. An uncaught inner throw rolls back everything. There are no savepoints, so an inner throw that the outer callback catches does *not* undo the inner writes (characterized).
  - A Promise-returning callback throws "must be synchronous" and is rolled back.
  - The depth counter resets after a throw.

  Verify that the file passes.
- [ ] 2.6 Write `__tests__/db/repositories.test.ts` and `schema.test.ts`.
  - Repositories:
    - `insertRow` inserts only the given columns and returns the id.
    - `getRow` returns `null` for a missing id.
    - `updateRow` skips `undefined` fields and is a no-op for an empty patch (checked with `recordWrites`).
    - `deleteRow`.
    - `getPlanWithExercises` returns rows in position order with name and tips, or `null`.
    - `getSessionWithSets` returns exercises in plan position order and sets in `set_idx` order.
  - Schema:
    - The unique `parent_id` index rejects a second child.
    - `UNIQUE(workout_id, position)`.
    - The NOT NULL columns.
    - Foreign keys reject a `WorkoutExercise` for a missing plan and a `SessionSet` for a missing `SessionExercise`.
    - Deleting a referenced plan fails.
    - The migration is idempotent (running `SCHEMA` twice).

  Verify that both files pass.

## 3. Pure units (utils, chain helpers, component helpers)

- [ ] 3.1 Add `export` to the pure helpers listed in design D11: `plan-form.tsx` (`slotTops`, `listHeight`, `measuredHeights`, `reorderOffsets`), `progress-graph.tsx` (`placeTooltips`), `graphs-view.tsx` (`aggregateHistory`), `month-calendar.tsx` (`monthGrid`) and `replay-view.tsx` (`diff`, `toDraft`). Change nothing else. Verify that `git diff` shows only the added `export` keywords and that lint and tsc pass.
- [ ] 3.2 Write `__tests__/utils/{array,date,weight,routes}.test.ts`.
  - `updateAt` and `moveItem` (first↔last, same index, immutability).
  - `dateKey` zero-padding.
  - `formatFullDate` returns `""` for an invalid date.
  - `formatMinutes`: 0 s → "≈ 1 min", 29 s → 1, 90 s → 2, 3600 s → 60.
  - `formatStartedAt`: today → "Started today at 14:32", another day → "Started 21 Oct, 14:32", another year has the year appended.
  - `formatWeight`: 62.5, 60, 0, 1.2345 → "1.235", no trailing zeros.
  - `parseWeight`:
    - `""` and `"  "` → null
    - `"abc"` → null
    - `"-1"` → null
    - `"0"` → 0
    - `" 2 "` → 2
    - `"1,5"` → 1.5
    - `"1,5,5"` → null
    - `"Infinity"` → null
    - `"1e3"` and `"0x10"` characterized as accepted
  - `sessionRoute` shape.

  Verify that the files pass.
- [ ] 3.3 Write `__tests__/utils/tracking-timers.test.ts`.
  - `canActOn` truth table:
    - only `idle` timers are actionable
    - any `running` or `ringing` timer blocks every timer
    - an unfinished timer in an earlier exercise or an earlier set blocks
    - `done` and `skipped` unblock
    - out-of-range `e`/`i` → false (R-TRK-8)
  - `isFinished` (`ringing`, `done`, `skipped`).
  - `anyTimer`.
  - `withTimer` and `withSets` are immutable.
  - `silenced` turns only `ringing` into `done`.
  - `timersFit` checks shape.
  - `idleTimers`.
  - `outsideRange` boundaries are inclusive (seed 60 → 30 and 90 are inside).
  - `initialSeed` (R-TRK-4/6): no history → 0; a stored weight outside the range re-centres; inside keeps the seed.
  - `timerKeyFor` differs for the same id with a different `startedAt`.

  Verify that the file passes.
- [ ] 3.4 Write `__tests__/services/chain.test.ts` and the `sliderRange` tests.
  - `placeholders(1|3)`.
  - `getChild`.
  - `getChainIds`: the same root→tail order from any member; a missing plan → `[]`; a corrupt cycle → `[]` (with `allowInconsistentDb`).
  - `getPlanSessions` ordering, with ties broken by id.
  - `countPlanSessions`.
  - `sessionDurationSeconds`: in progress → null; unparsable → null; `ended < started` → null.
  - `estimateDurationSeconds` ignores in-progress sessions, averages, and returns null when there are none (R-PLAN-ESTIMATE).
  - `sliderRange`: 60 → 30..90; 0 → 0..100; 0.5 → 0.25..0.75 (R-TRK-4).

  Verify that the files pass.
- [ ] 3.5 Write `__tests__/components/helpers.test.ts` for the D11 exports.
  - `slotTops`, `listHeight` (0 / 1 / n rows) and `measuredHeights` (null until every height is known).
  - `reorderOffsets` for variable heights, moving up and down. The offsets must reproduce `moveItem`'s layout.
  - `placeTooltips`:
    - above by default
    - below when preferred
    - flips side when it doesn't fit
    - pins to the side with more room
    - clamps horizontally at both edges
    - a plot shorter than the block pins to the top
  - `aggregateHistory`: one point per `planVersionId@date`; a running average; the max; the `own` flag; 0 weights count (R-SESS-3).
  - `monthGrid`:
    - Monday-first leading blanks
    - a month starting on Monday (no blanks) and on Sunday (6 blanks)
    - Feb 2028 (29 days)
    - rows padded to 7
  - `toDraft` and `diff`:
    - unchanged → no changes (unrounded weight)
    - only changed fields are reported
    - blank or invalid reps or weight → the exact message
    - whitespace feedback → null
    - unchanged null feedback is not reported (R-SESS-4)

  Verify that the file passes.

## 4. WorkoutService: create, modify, reactivate, reads

- [ ] 4.1 Write `__tests__/services/workout-create.test.ts` (R-PLAN-CREATE, R-PLAN-VALIDATE).
  - The root is active with `parent_id` NULL, exercises at positions 1..n in the given order, and the title and names trimmed.
  - Tips: blank → NULL, otherwise stored as given.
  - Rejections, each checked with `expectRejectedUnchanged` and its exact message:
    - blank or whitespace title
    - blank name
    - sets or reps of 0, −1, 1.5, NaN or Infinity
    - rest of −1, 1.5 or NaN
  - Rest 0 is accepted.
  - An existing `Exercise` row is reused by exact trimmed name.
  - A new name inserts a row.
  - **KB-1**: a `test.failing` checking that `createPlan` and `modifyPlan` with `exercises: []` are rejected with nothing persisted. Add the KB-1 entry to `guidelines/known bugs`.

  Verify that the file passes and that the meta test sees KB-1.
- [ ] 4.2 Write `__tests__/services/workout-modify.test.ts` (R-PLAN-MODIFY).
  - Title only → same id, no new row.
  - Tips only → same id, the `Exercise.tips` row updated.
  - Title and tips → in place.
  - Identical input → nothing written (`recordWrites`).
  - Clone, triggered separately by a reordered list, a changed sets, reps or rest, an added exercise and a removed exercise. Each clone has `parent_id` = the original, is active, and the original is hidden. Clone exercises keep their `exercise_id`s by name, and a new name gets a new id. The original's exercises and sessions are unchanged.
  - A name differing only by surrounding whitespace counts as the same exercise.
  - The service contract on tips: `tips: undefined` keeps the stored tips, and `null` or `""` clears them.
  - Modifying a hidden plan, a plan with a child, or a missing plan → rejected unchanged, with its message.
  - Three successive edits build a 4-version chain whose tail is the only active plan.

  Verify that the file passes.
- [ ] 4.3 Write `__tests__/services/workout-reactivate.test.ts` (R-PLAN-REACTIVATE, R-VIEW-3 data).
  - An archived tail without a child is un-hidden in place: same id, sessions kept, nothing else written.
  - An archived plan P with a child is cloned as the child of the current tail T, with P's title and exercises (`exercise_id`, position, sets, reps, rest). The clone is active and is the returned id. T is hidden if it was active, and stays hidden if it was archived by a delete. P stays hidden.
  - Reactivating the root of a 3-version chain, and then reactivating again from the new chain.
  - Active, missing → rejected unchanged.
  - The chain invariants hold after each step.

  Verify that the file passes.
- [ ] 4.4 Write `__tests__/services/workout-reads.test.ts`.
  - `getActivePlans` (R-PLAN-MRU, R-HOME-2/3):
    - ordered by the latest *completed* `started_at`, descending
    - ties broken by id
    - never-tracked plans last, by id
    - computed per version (a fresh clone has no `lastTrackedAt` or estimate)
    - an in-progress session changes neither order, `lastTrackedAt` nor estimate
    - hidden plans excluded
  - `getEstimatedDuration`: average of completed sessions, in seconds; null when there are none; in-progress sessions ignored.
  - `getPlanDetail`:
    - parent `{id,title}`
    - `archived`, `canReactivateParent`, `hasChild` for root, middle and tail, active and archived
    - exercises in order with tips null or text
    - missing → null

  Verify that the file passes.

## 5. Deletion safety

- [ ] 5.1 Write `__tests__/services/deletion-safety.test.ts`, part plans (R-PLAN-DELETE, R-PLAN-DEFERRED, R-INV-3).
  - A session-less tail is hard-deleted with its `WorkoutExercise` rows, and the `Exercise` rows remain.
  - A tail with completed sessions is hidden, with every session, exercise and set row kept.
  - A tail whose *only* session is in progress is hidden, not deleted.
  - Deleting a non-tail (hidden, or with a child) or a missing plan → rejected unchanged.
  - The cascade from a deleted tail removes every session-less hidden ancestor up to the root, and stops at the first ancestor with a session, which stays hidden with its child gone and is now the tail.
  - `runDeferredHardDelete` is a no-op on a missing id, on an active plan, on a hidden plan with a child, and on a hidden plan with a session.
  - Rows of other chains and all `Exercise` rows are identical before and after (snapshot diff limited to the target chain).

  Verify that the file passes.
- [ ] 5.2 Extend `deletion-safety.test.ts` with sessions (R-SES-DELETE, R-PLAN-DEFERRED).
  - `deleteSession` removes exactly its `SessionExercise` and `SessionSet` rows and leaves other sessions of the same plan byte-identical.
  - On an active plan, nothing else changes.
  - The last session of an archived tail → the plan is hard-deleted, and the walk continues to session-less ancestors.
  - The last session of a hidden middle version that has a child → the plan is kept.
  - With two sessions on an archived tail, the first delete keeps the plan and the second removes it.
  - Discarding the in-progress session → `sessionInProgress()` is null and the deferred delete runs.
  - Missing session → rejected unchanged.
  - Rowid reuse: after the newest session is deleted, a new session may get the same id, but its rows are fresh (no stale sets).

  Verify that the file passes.

## 6. TrackingService

- [ ] 6.1 Write `__tests__/services/tracking-start.test.ts` (R-SES-START, R-SES-SEED, R-SES-FEEDBACK, R-INV-4).
  - The rows mirror the plan: one `SessionExercise` per exercise in position order, one set per planned set with `set_idx` 1..n, target reps, `started_at` = now and `ended_at` NULL.
  - Seeds are per set index, from the most recent *completed* session of the chain that has that set:
    - a set added later (index 4 of 4, after 3-set history) has weight 0 and no history
    - a 0 weight is a seed
    - an in-progress session never seeds
    - an older session supplies set 3 when the newest only had 2 sets
    - seeds come across chain versions
  - Feedback prefill:
    - comes from the newest completed session containing the exercise, across versions
    - a newest NULL stays NULL (older text not resurrected)
  - No seed or feedback from another chain with the same exercise name.
  - Start is rejected unchanged while any session is in progress (same plan or another), and for an archived or missing plan.

  Verify that the file passes.
- [ ] 6.2 Write `__tests__/services/tracking-record.test.ts` (R-SES-RECORD, R-SES-COMPLETE).
  - `updateSet` on in-progress and completed sessions: reps only, weight only, both, and `{}` (no write).
  - Weights are rounded to 3 decimals: 62.12345 → 62.123, 0.0005 → 0.001.
  - 0 is accepted.
  - Rejected unchanged, with messages:
    - reps of −1, 1.5 or NaN
    - weights of −0.1, NaN or Infinity
    - positions of 0, n+1 or 1.5
    - a missing `setIdx`
    - an unknown session
  - `position` follows plan order, not insertion order.
  - `setFeedback`: whitespace or `""` → NULL; `null` → NULL; text is stored exactly, surrounding spaces included.
  - `completeSession` sets `ended_at` = now. Completing again keeps the original `ended_at` (time advanced between calls). Missing → rejected.

  Verify that the file passes.
- [ ] 6.3 Write `__tests__/services/tracking-state.test.ts` (R-TRK-1 data, `getTrackingState`).
  - Missing plan → null.
  - The plan's own in-progress session is overlaid: reps, weight and feedback as stored.
  - Another plan's in-progress session → the fresh state.
  - Slider bounds come from the history seed, not the current weight, so they stay fixed while editing.
  - `hasHistory`, `seed`, `isLast`, `restSecs` and `targetReps`.
  - The state works for an archived plan that still holds the in-progress session.
  - `lastWeightForSet` and `lastFeedbackForExercise` match the start-time seeds and prefill.

  Verify that the file passes.
- [ ] 6.4 Write `__tests__/services/tracking-reads.test.ts` (R-SES-HISTORY, R-SES-DAY, `getSessionDays`, `getDaySessions`, `getSessionReplay`, `sessionInProgress`), following design D13 about `hide-in-progress-from-progress`.
  - `getExerciseHistory`: every set of every chain version, oldest first, tagged with `planVersionId`, 0 weights included, current in-progress values included per the current spec, other chains excluded.
  - `getSessionDays`:
    - distinct ascending days
    - month boundaries (31 Oct vs 1 Nov)
    - year padding
    - invalid years −1 and 10000, and invalid months 0, 13 and 1.5 → throw
  - `getDaySessions`:
    - malformed dates (`""`, `"2026-1-5"`) → throw
    - oldest first
    - `durationSeconds` absent while in progress
    - includes sessions of archived plans
  - `getSessionReplay`: plan order, set order, exact stored values and feedback; missing → null.
  - `sessionInProgress` returns `{id, planId, planTitle, startedAt}`, or null.
  - **SG-1**: with `TZ=Europe/Rome`, a session started at 00:30 local on 28 Oct is listed under `2026-10-27`. Add the SG-1 entry to `guidelines/known bugs`.

  Verify that the file passes.

## 7. Cross-cutting data integrity

- [ ] 7.1 Write `__tests__/services/session-interactions.test.ts` (R-INV-4, R-HOME-3, R-PLAN-MODIFY/DELETE/REACTIVATE while a session is in progress).
  - Modify the tracked plan mid-session: the session stays on the original (now hidden). `updateSet`, `getTrackingState(original)` and `completeSession` all still work. The clone's next session seeds from it after completion.
  - Delete the tracked plan mid-session: the plan is hidden. Then:
    - complete → an archived plan with a completed session (reachable via Progress, reactivatable)
    - or discard → the plan is hard-deleted by the deferred walk
  - Reactivate an older version while the tail holds the in-progress session: the tail is hidden and keeps the session, and the session can still be completed.
  - Start → discard → start again works.
  - Start on plan A, complete, then start on plan B.

  Verify that the file passes.
- [ ] 7.2 Write `__tests__/services/atomicity.test.ts` (design D5). With `failOn` triggers, each of the following throws and leaves the snapshot unchanged:
  - the 3rd `SessionSet` insert of `startSession`
  - the 2nd `WorkoutExercise` insert of `createPlan`
  - the `hidden = 1` update of `modifyPlan` (clone path)
  - the tips update of `modifyPlan` (in-place path)
  - the ancestor delete inside `deletePlan`'s cascade
  - the tail-hide update of `reactivatePlan` (clone path)
  - the plan delete inside `deleteSession`'s deferred walk

  Verify that the file passes.
- [ ] 7.3 Write `__tests__/services/sanitization.test.ts`.
  - Quote-, semicolon- and SQL-like titles, names, tips and feedback (`'); DROP TABLE WorkoutPlan;--`) round-trip exactly, with every table intact.
  - Unicode and emoji names, and a 1,000-character title, round-trip.
  - Names are trimmed before matching.
  - Rest `-0` is stored as 0.
  - Ids that are non-integer or NaN reach every service read without a throw and return null or empty, and every write rejects them unchanged.

  Verify that the file passes.
- [ ] 7.4 Write `__tests__/services/spec-gaps.test.ts`:
  - **SG-2**:
    - a tips edit in chain A changes the same-named exercise in chain B
    - renaming `Squat` → `squat` gives the exercise a new identity, and its seeds restart
  - **SG-3**: the same name twice in one plan shares an `exercise_id`, and the second position seeds from the first position's newer set.

  Add the SG-2 and SG-3 entries to `guidelines/known bugs`. Verify that the file and the meta test pass.
- [ ] 7.5 Write `__tests__/services/random-sequences.test.ts` (design D8): 6 fixed seeds × 250 weighted random operations, valid and invalid. After every step, run `assertDbConsistent`, and when the step threw, also check the snapshot is unchanged. Failures report the seed, step and operation, and `TEST_SEEDS` overrides the seeds. Verify that it passes and runs in under 20 s locally.

## 8. UI harness and component tests

- [ ] 8.1 Implement `test/render.tsx`:
  - `renderApp(initialUrl)`, through `renderRouter` over `src/app` with the inline-map fallback (design D9).
  - `expectDialog(title, message?)`, `pressDialogButton(text)` and `dismissDialog()`, which uses the backdrop.
  - `drainDialogs()`, wired into the global `afterEach`. It fails a test that leaves an unconsumed alert.
  - Fake-timer helpers.

  Verify with a smoke test that `renderApp('/')` lands on `/workouts` showing "No plans yet.", and that a dialog left open fails the test.
- [ ] 8.2 Write `__tests__/components/dialog.test.tsx` (R-NAV-4, app-dialogs).
  - `showDialog` defaults to a single OK.
  - FIFO queue: a second dialog appears after the first closes.
  - A button runs its `onPress` and closes.
  - A button that opens another dialog replaces the current one, with no flash of an empty modal.
  - A backdrop tap and Android back (`onRequestClose`) both run the cancel button's action, or do nothing without one.
  - A tap on the surface does not close.
  - Destructive buttons use `theme.destructive` in light and dark.
  - Two short labels sit side by side.
  - `showConfirm` puts Cancel first.
  - `attempt` returns true or false and shows the error message under the given title.

  Verify that the file passes.
- [ ] 8.3 Write `__tests__/components/plan-form.test.tsx` (R-CREATE-1/2).
  - Starts with one blank row; "Add exercise" and "Delete exercise" add and remove rows.
  - Saving with zero rows shows "Add at least one exercise" and doesn't call `onSubmit`.
  - Field mapping: title as typed; name trimmed; numbers via `Number`. The blank-tips mapping is *not* asserted here (that is the KB-2 surface, see 9.3).
  - An `onSubmit` throw → a "Could not save plan" dialog with its message, and the form is kept.
  - Drag reorder through `onLayout` heights and the row drag callbacks moves rows up and down, and `onSubmit` receives the new order. Heights move with their rows.
  - Add and delete are ignored while a drag is in flight.

  Verify that the file passes.
- [ ] 8.4 Write `__tests__/components/tracking-set-row.test.tsx` and `tracking-exercise.test.tsx` (R-TRK-2/3/4/6/13 view).
  - "Set N" and "N reps". "Fewer reps" is disabled at 0, and +/− call `onRepsChange(±1)`.
  - Slider props: min, max, step 0.5, and the value clamped into the range; a non-finite value → min.
  - While sliding, the label shows the live value. On release, `onWeightChange` is called once.
  - Tapping the weight label shows an input prefilled with the formatted weight.
  - Submit plus blur reports a valid value exactly once (`"1,5"` → 1.5). Invalid input reports nothing and restores the label.
  - Exercise card:
    - tips appear once when present
    - a timer is shown after every set
    - feedback typing calls `onFeedbackChange`
    - end-editing calls `onFeedbackCommit`
    - "Clear" is disabled when empty and calls `onFeedbackClear`

  Verify that both files pass.
- [ ] 8.5 Write `__tests__/components/rest-timer.test.tsx` (R-TRK-7/9).
  - Idle: "Skip" and "Rest" are enabled only when `canAct`, and the clock shows the full `m:ss`.
  - Running: "Resting", and the clock rounds up remaining seconds (61 s → "1:01", 0.2 s → "0:01").
  - Ringing: "Stop" calls `onStop` and the fill is red.
  - Done and skipped: "Done" / "Skipped", with a green fill and label.
  - `formatClock` never goes negative.

  Verify that the file passes.
- [ ] 8.6 Write `__tests__/components/replay-view.test.tsx` (R-SESS-2/4).
  - Read-only lines are `Set 1 · 8 reps · 62.5 kg`, plus `0 kg` for 0 and up to 3 decimals. Feedback appears only when non-empty.
  - Edit swaps in inputs labelled in kg; the steppers floor at 0.
  - Save:
    - an invalid value → an "Invalid value" dialog with the exact message; the view stays in edit mode and `onSave` isn't called
    - a valid edit → `onSave` with only the changed values, then the view returns to read-only
    - `onSave` throwing → a "Could not save session" dialog, still in edit mode
  - Cancel discards the draft.

  Verify that the file passes.
- [ ] 8.7 Write `__tests__/components/progress-graph.test.tsx` and `graphs-view.test.tsx` (R-SESS-3), using the real services for `GraphsView`.
  - Progress graph:
    - tick labels "0 kg", half and top
    - an all-zero exercise draws on the baseline
    - segments are solid only between two own points, dashed otherwise
    - red is drawn 3 px above blue
    - the current session's dots have r = 6, others 3.5
    - own dots are filled, other dots hollow
    - only the first and last dates are labelled, and a single point is centred
    - tapping a dot calls `onSelect` with its series, or `"both"` when the two dots are under 24 px apart
    - tooltips show "Heaviest" / "Average" and the exact kg, inside the plot area
  - Graphs view:
    - one card per exercise in plan order
    - "No recorded weights yet"
    - the "Include other versions" switch is on at mount; off filters to own-version points and shows "No recorded weights on this version"
    - toggling closes the tooltip
    - at most one tooltip is open across graphs
    - tapping the same dot or the background closes it
    - tapping another graph's dot moves it

  Verify that both files pass.
- [ ] 8.8 Write `__tests__/components/{month-calendar,month-year-picker,resume-card,presentational}.test.tsx` (R-PROG-1/2, R-HOME-8 view).
  - Calendar: the weekday header starts on Monday; only highlighted days are pressable, with a long-date accessibility label; the today ring; `onDayPress` gets the `YYYY-MM-DD` key.
  - Picker: Dec → Jan of the next year and Jan → Dec of the previous; the year steppers keep the month; "Today" is disabled when current.
  - `ResumeCard`: "Resume" and "`<title>` · Started today at 14:32", with press and long-press delegated. `ResumeFooter` renders nothing without a session.
  - `SummaryCard` detail order and press handlers; `ExerciseBlock` "3 × 8 · rest 90 s" with tips only when present; `TopTabBar` selected state and `onSelect`; `CenteredMessage`; `PrimaryButton`.

  Verify that the files pass.

## 9. Screen tests (real router and services)

- [ ] 9.1 Write `__tests__/screens/home.test.tsx` (R-HOME-1…8, R-PLAN-DELETE UI).
  - The app bar title is "Workout plans", and "+" opens `/workouts/create`.
  - No visible screen text contains "workout", excluding plan titles and dialogs.
  - Cards come in MRU order with "Last tracked 21 Oct", the year added for another year, "Never tracked", "≈ N min" and "No duration estimate".
  - Empty state: "No plans yet." with a create button.
  - A tap starts a session and pushes `/workouts/tracking/<id>`; the database has one in-progress session.
  - A tap while a session is in progress shows "In progress: `<title>`" with Resume / Complete / Discard / Cancel, and no session is created. The four buttons:
    - Resume navigates to tracking
    - Complete sets `ended_at`
    - Discard asks "Discard this session?" and then deletes
    - Cancel changes nothing
  - Long-press shows View, Edit, Delete and Cancel. Delete confirms "Delete this plan?", then the card disappears and the database follows R-PLAN-DELETE (hard vs hidden).
  - The Resume card sits above the tab bar while a session is in progress, the tracked plan's card is still listed unchanged (R-HOME-3), and the card disappears after Complete or Discard.
  - The choice dialog never appears on launch or focus (R-HOME-7).

  Verify that the file passes.
- [ ] 9.2 Write `__tests__/screens/create.test.tsx` (R-CREATE-3, R-PLAN-VALIDATE UI). Each validation case shows "Could not save plan" with the service message, and nothing is persisted:
  - blank title
  - blank name
  - sets, reps or rest that are empty, `abc`, `2.5` or `-1`

  A valid save returns to home and the new card appears. Rows saved after a drag reorder keep the displayed order. Verify that the file passes.
- [ ] 9.3 Write `__tests__/screens/edit.test.tsx` (R-EDIT-1/2, R-PLAN-MODIFY UI).
  - The form is prefilled with title, exercises, numbers and tips.
  - Saving a title-only change keeps the same id; a list change creates a clone with the old version hidden; both return back.
  - A validation error shows a message and nothing changes.
  - An archived, missing or `abc` id shows "This plan can't be edited" with no form.
  - **KB-2**: a `test.failing` that clears an exercise's tips, saves, and expects `Exercise.tips` to be NULL and the view screen to show no tips. Add the KB-2 entry to `guidelines/known bugs`.

  Verify that the file passes and that the meta test sees KB-2.
- [ ] 9.4 Write `__tests__/screens/view.test.tsx` (R-VIEW-1…4).
  - Title, the "From: `<parent>`" link (which works for an archived parent), and exercise blocks in order with tips only when present.
  - "Plan not found" for a missing or `abc` id.
  - Reactivate is shown only when the viewed plan is archived, never on an active plan whose parent is archived. Its confirmation reads "This version becomes the active version again." when there's no child, and "A copy of this version becomes the active version of the plan." otherwise.
  - Confirming reactivates (checked in the database) and goes back; cancelling changes nothing.
  - Data refetches on focus: reactivate from a deeper parent view, go back, and the hidden state shows.

  Verify that the file passes.
- [ ] 9.5 Write `__tests__/screens/tracking-values.test.tsx` (R-TRK-1…6, R-TRK-13).
  - "No session in progress for this plan" when the session is for another plan, when there's none, and for an `abc` id.
  - Resuming shows the recorded reps, weights and feedback.
  - +/− writes reps immediately, with a minimum of 0.
  - A slider release writes the weight.
  - R-TRK-5 cascade, checked with `recordWrites`:
    - the first set-1 change without history writes set 1 and every no-history set below it, and those sets take its range
    - sets with history are untouched
    - a second set-1 change and changes to other sets write only that set
    - leaving and returning allows a cascade again
  - R-TRK-6: a typed weight inside the range keeps the range; outside it, the range re-centres; `0` is accepted; invalid input writes nothing.
  - Feedback is written on end-editing; Clear writes NULL; an untouched prefill is not rewritten.
  - A write failure (`failOn`) alerts "Could not save …" and the screen shows the database values again.

  Verify that the file passes.
- [ ] 9.6 Write `__tests__/screens/tracking-timers.test.tsx` (R-TRK-7…12, R-TRK-14), with fake timers, AppState, Vibration and volume-key fakes.
  - Timer gating (R-TRK-8): order across sets and exercises, and only one timer running at a time.
  - Running shows the countdown. At zero the timer rings: `Vibration.vibrate([0,800,400], true)`, volume-down is armed, and the set's displayed reps and weight are written (R-TRK-10).
  - Skip writes the set immediately.
  - Ringing ends, moving to "Done" and cancelling the vibration, on any of: "Stop", `pressVolumeDown()`, `setAppState('background')`, or navigating away.
  - A timer that expires while the screen is away finishes as "Done" without ringing.
  - Timer state survives leaving and returning (R-TRK-12), and resets after discard plus a new session that reuses the session id.
  - Complete with unfinished timers asks "Complete workout?" with "1 rest timer hasn't finished." or "N rest timers haven't finished." Cancelling changes nothing. Confirming writes the focused feedback, sets `ended_at`, writes no set values (`recordWrites`) and navigates back.
  - **SG-5**: resuming from the Progress tab and completing returns to Progress.
  - **KB-4**: a `test.failing` that starts a timer, backgrounds the app, advances past the end, returns to `active`, and ticks. It expects "Done", no `Vibration.vibrate` and no ringing.

  Add the KB-4 and SG-5 entries to `guidelines/known bugs`. Verify that the file and the meta test pass.
- [ ] 9.7 Write `__tests__/screens/progress.test.tsx` (R-PROG-1…3, R-SES-DAY UI).
  - The calendar opens on the current month with today ringed, and session days are highlighted.
  - Other days are inert.
  - A tap on a day with one session opens `/progress/session/<id>` with `startedAt`; a day with several opens `/progress/day/<date>`.
  - Month and year stepping refetches.
  - The Resume card is shown below the calendar. After Complete from its hold dialog, the card goes away and the day is highlighted; after Discard, the highlight is removed.
  - A year past 9999 shows a "Could not load sessions" alert, not a crash.

  Verify that the file passes.
- [ ] 9.8 Write `__tests__/screens/day.test.tsx` (R-DAY-1…4).
  - The title is the long local date.
  - Exactly one session forwards to the session screen, and back skips the day screen.
  - Two or more show cards with title, local start time, "≈ N min" or "In progress", oldest first.
  - Tap → session screen.
  - Long-press → "Delete this session?"; confirm deletes (checked in the database, with R-PLAN-DEFERRED effects) and the list reloads in place; removing down to 1 stays on the screen; empty → "No sessions on this day".
  - A malformed date shows a "Could not load sessions" alert and the empty message.
  - After Complete or Discard from the Resume card's hold dialog, the list reloads.
  - **KB-3**: a `test.failing` that deletes today's in-progress session from the day list and expects the Resume card to disappear. Add the KB-3 entry to `guidelines/known bugs` (note design D13).

  Verify that the file and the meta test pass.
- [ ] 9.9 Write `__tests__/screens/session-detail.test.tsx` (R-SESS-1…5).
  - The title link is in the accent colour and opens `/workouts/view/<own version>` for active and archived versions. From there, reactivating an archived version works, and back returns to the session.
  - The date header comes from `startedAt`.
  - The Replay and Graphs tabs switch by tap.
  - An unsaved Replay draft survives switching tabs (both stay mounted).
  - Replay edit and save writes only the changed values (`recordWrites`), and the view re-renders from the database.
  - Graphs are built from the chain history, with the viewed session's points marked.
  - "Session not found" for a missing or `abc` id.
  - **SG-6**: with `failOn` on the second `SessionSet` update, saving two changes leaves the first one written and shows the error.

  Add the SG-6 entry to `guidelines/known bugs`. Verify that the file and the meta test pass.
- [ ] 9.10 Write `__tests__/screens/navigation.test.tsx` (R-NAV-1…3, R-HOME-8 placement).
  - `/` redirects to `/workouts`.
  - The two tabs are Workouts and Progress, and nothing else.
  - Stack titles: "New plan", "Edit plan", "Plan", "Workout".
  - The Resume card is shown on Workouts, Progress and the nested day screen. It is the same element across tab switches, and it is absent on pushed screens (view, tracking, session).
  - The card refreshes when the tabs regain focus after tracking completes.

  Verify that the file passes.

## 10. Integration checks

- [ ] 10.1 Add `__tests__/meta/rule-coverage.test.ts`. It extracts every `R-INV-*`, `R-PLAN-*` and `R-SES-*` id from `guidelines/SPEC-LLM.md` §3–§5 and asserts that each appears in at least one test title under `__tests__/`. Verify that it passes, and that removing one id from a title makes it fail with that id.
- [ ] 10.2 Run `npm run test:coverage` and raise the `src/db`, `src/services` and `src/utils` thresholds in `jest.config.js` to the measured line and branch values rounded down to the nearest 5 (design D15). Verify that `npm run test:coverage` passes with the new thresholds.
- [ ] 10.3 Review `guidelines/known bugs`. Every entry needs rule ids, a symptom, a repro, a location and a test path, and the meta test must pass. Cross-check the file against `guidelines/fixme` (SG-2 refers to its name-matching item). Verify by reading the file against design D12.
- [ ] 10.4 Final gate: run `npm test` three times in a row, then `npx expo lint` and `npx tsc --noEmit`. Verify that all three test runs give identical results, with no flaky test and no open-handle warning, and that lint and typecheck are clean.
