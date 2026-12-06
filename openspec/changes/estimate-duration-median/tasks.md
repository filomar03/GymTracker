# Tasks

## 1. Median of the last 10

- [x] 1.1 In `src/services/chain.ts`, change `estimateDurationSeconds` to the median of the last `ESTIMATE_WINDOW = 10` usable durations, in input order, with the even count taking the mean of the middle pair and null when none is left (design decision 1). Update its doc comment and the one on `getEstimatedDuration` in `src/services/workout.ts`. Verify: `npx tsc --noEmit`.
- [x] 1.2 Update the U-13 `estimateDurationSeconds` bullet in `guidelines/test catalog`: median, even pair, the 10 most recent in input order, nulls left out before the window. Change its test in `__tests__/utils/chain-helpers.test.ts` (title "U-13 R-PLAN-ESTIMATE: estimateDurationSeconds takes the median of the 10 most recent completed sessions…"): odd [30, 40, 300] min → 40, even [30, 40, 50, 300] → 45, 12 sessions with the two oldest at 120 → 30, an unusable or in-progress last session not taking a slot, empty or all unusable → null. Verify: `npm test -- chain-helpers` passes and `src/services` coverage holds.
- [x] 1.3 Update the SQ-05 entry in `guidelines/test catalog` ("the median of the 10 most recent completed durations…") and its test in `__tests__/services/workout-reads.test.ts`: the existing 30 and 90 min pair still gives 3600 (the mean of the middle pair), and add a third session of 300 min to show the median (90 min → 5400) on both `getEstimatedDuration` and the card. Verify: `npm test -- workout-reads` passes.
- [x] 1.4 Update R-PLAN-ESTIMATE in `guidelines/SPEC-LLM-v2.md` per design decision 3. Verify: the text matches the `service-layer` delta.

## 2. Verify

- [x] 2.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test` (`npm run test:coverage` for the `src/services` thresholds), and report any failure. Verify: all of them pass.
