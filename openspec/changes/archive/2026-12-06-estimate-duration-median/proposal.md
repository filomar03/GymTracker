# Proposal

## Why

A plan's estimated duration (R-PLAN-ESTIMATE) is today the mean of **all** its completed sessions. One outlier skews it: a session left open for hours, or one cut short. Very old sessions also keep weighing on it after the user's pace has changed. The median of the most recent sessions resists outliers and follows the current pace.

## What Changes

- The estimated duration of a plan version becomes the **median** duration of its **10 most recent** completed sessions, most recent by start time. With fewer than 10, it uses all of them.
- With an even number of sessions, the median is the mean of the two middle durations.
- What doesn't change:
  - Unusable sessions (ended before they started) and the session in progress are left out before the 10 are picked, so they never take one of the slots.
  - The estimate is still per plan version (a fresh clone has none).
  - It's absent with no completed session.
  - The card still shows it as "N min estimated duration".
- Nothing changes in the database.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-layer`: in "WorkoutService returns plan view models", the estimated duration changes from the average of all completed sessions to the median of the last 10.

## Impact

- Code:
  - `src/services/chain.ts`: `estimateDurationSeconds` computes the median of the 10 most recent usable durations.
  - `src/services/workout.ts`: the doc comment of `getEstimatedDuration`.
- Tests: U-13 (`__tests__/utils/chain-helpers.test.ts`) and SQ-05 (`__tests__/services/workout-reads.test.ts`), with their entries in `guidelines/test catalog`.
- Docs: R-PLAN-ESTIMATE in `guidelines/SPEC-LLM-v2.md`. `guidelines/db_schema` stays unchanged.
- Visible effect: the estimate on home cards can change for plans with outliers or more than 10 sessions.
