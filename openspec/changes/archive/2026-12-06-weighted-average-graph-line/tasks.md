# Tasks

## 1. Rep-weighted average

- [x] 1.1 In `src/utils/graph-points.ts`, change `aggregateHistory` to accumulate Σ(weight × reps) and Σreps per `version@start` group and set `average` to their ratio (design decision 1). Update its doc comment and the `GraphPoint.average` comment ("rep-weighted average weight; history has reps ≥ 1"). Verify: `npx tsc --noEmit`.
- [x] 1.2 Update U-16 in `guidelines/test catalog` ("a rep-weighted average, Σ weight × reps / Σ reps, …"). Rework its tests in `__tests__/components/helpers.test.ts`:
  - Give the `point` helper a `reps` parameter (default 8), so the existing equal-rep expectations (70, 90, 5, 15) still hold.
  - Add a case where 100 × 10, 100 × 10 and 120 × 2 give `toBeCloseTo(2240 / 22)` with max 120.
  - Add a 0 kg case where 0 × 12 and 20 × 4 give 5.

  Verify: `npm test -- helpers` passes and `src/utils` coverage stays at 100%.
- [x] 1.3 Update R-CMP-GRAPH-1 in `guidelines/SPEC-LLM-v2.md` per design decision 3. Verify: the wording matches the `progress-and-navigation` delta.

## 2. Verify

- [x] 2.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test` (with `npm run test:coverage` for the thresholds), and report any failure. Verify: all of them pass. Screen-level graph tests (C-G and C-GV entries) that assert plotted averages must still pass. If one fails, it's because its fixture has unequal reps: update its expectation and its catalogue text in the same commit.
