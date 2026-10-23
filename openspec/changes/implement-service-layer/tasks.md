# Tasks

## 1. Foundation

- [x] 1.1 Add `transaction(fn)` to `src/db/client.ts` using `withTransactionSync` and verify a deliberately failing multi-statement operation rolls back (run a two-insert script that throws after the first insert; confirm no rows were written)
- [x] 1.2 Create `src/services/types.ts` with the pinned view models from design.md (`PlanCard`, `ExerciseBlock`, `PlanDetail`, `TrackingState` + `TrackingExercise`/`TrackingSet`, `SessionSummary`, `SessionReplay`, `ExerciseProgressPoint`, `InProgressSession`) and verify `npx tsc --noEmit` passes on the new file
- [x] 1.3 Create `src/services/chain.ts` with `getChain`, `getTail`, `getPlanSessions`, `getLatestSessionPerPlan`, and `estimateDurationSeconds`, and verify chain walking returns root→tail order and the correct tail for a three-version chain built via a dev-console script

## 2. WorkoutService (`src/services/workout.ts`)

- [x] 2.1 Implement `createPlan` (new chain root, exercise rows reused by name or inserted) and verify a created plan is the only active plan of its chain with exercises in position order (dev-console script: create, then read back via `getPlanWithExercises`)
- [x] 2.2 Implement `modifyPlan` (title-only in place; exercise-list change → clone as new tail inside a transaction, original hidden, `exercise_id`s reused) and verify both branches: a title-only save changes no chain length, and a list change produces one new active tail with the original hidden (dev-console script)
- [x] 2.3 Implement `deletePlan` (tail only; hard-delete with upward invariant propagation when session-less, hide when sessions exist; throws for non-tail) and verify each branch via a dev-console script: session-less chain of three ends with only the session-holding ancestor, and a session-holding tail ends hidden with all sessions intact
- [x] 2.4 Implement `reactivatePlan` (clone the archived plan as a child of the chain's current tail, clone active, original stays hidden; throws if the plan is not archived) and verify via a dev-console script that the chain tail changes and the archived plan keeps its sessions
- [x] 2.5 Implement `getActivePlans` with MRU order (latest `started_at` DESC, ties `id` ASC; no-session plans last by `id` ASC) plus `estimatedDurationSeconds` and verify ordering and the average-duration value against a seeded chain of plans with known session timestamps
- [x] 2.6 Implement `getPlanDetail` (`PlanDetail` with parent id/title, `canReactivateParent`, exercises as `ExerciseBlock[]`) and verify it matches a plan with an archived parent (dev-console script reads the detail and checks parent + flag)

## 3. TrackingService (`src/services/tracking.ts`)

- [x] 3.1 Implement `startSession` (throws while a session is in progress; creates the session row with `started_at` now / `ended_at` null and mirrors `SessionExercise`/`SessionSet` rows with target reps and `weight = 0` inside a transaction) and verify via a dev-console script that the session mirrors the plan and a second `startSession` throws
- [x] 3.2 Implement `sessionInProgress` and verify it returns the single in-progress session's id/plan/title/`started_at` when one exists and null after completion or discard
- [x] 3.3 Implement `updateSet` and `setFeedback` (write recorded reps/weight/feedback by position + `set_idx`) and verify a round-trip: update a set, read back via `getSessionWithSets`, and confirm the values match
- [x] 3.4 Implement `completeSession` (set `ended_at`) and verify the session's `ended_at` is set and `sessionInProgress` returns null
- [x] 3.5 Implement `deleteSession` (remove the session and its recorded data; trigger the deferred hard delete when the removed session was the last one keeping a hidden plan alive) and verify via a dev-console script that deleting the last session of a chain hard-deletes the hidden plan
- [x] 3.6 Implement `getTrackingState` (per-set target/current reps, `hasHistory` with slider bounds seeded ±50% from `lastWeightForSet`, no-history flag for text input, rest-timer data `restSecs`/`isLast`, feedback prefilled from the chain's most recent session) and verify seeded values against a chain with known prior weights and feedback
- [x] 3.7 Implement the progress reads: `getDaySessions` (`SessionSummary[]` for a date), the distinct session days for a calendar month, and `getSessionReplay` (recorded sets + feedback per exercise) and verify against a day with one completed session (summary duration correct) and a replay that shows exactly the recorded values
- [x] 3.8 Implement the chain-scoped history lookups: `getExerciseHistory` (all recorded sets across the chain by `exercise_id`, each point marked with its plan version), `lastWeightForSet`, and `lastFeedbackForExercise` and verify history includes a parent version's sets marked with that version while excluding an unrelated plan with the same exercise name

## 4. Integration verification

- [x] 4.1 Run `npx tsc --noEmit` across the project and confirm zero errors
- [x] 4.2 Run `npx expo lint` and confirm zero findings
- [x] 4.3 Run the end-to-end dev-console scenario: create a plan, modify it (clone), start + complete a session, delete the tail (hide), start + discard a second session, delete the tail again (hard delete), and re-verify the chain state after each step matches the `workout-plans`/`session-tracking` specs
