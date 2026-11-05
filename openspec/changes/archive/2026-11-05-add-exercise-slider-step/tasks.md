## 1. Data model

- [x] 1.1 Add `slider_step REAL NOT NULL DEFAULT 0.5` to `Exercise` in `src/db/schema.ts`, the guarded `ALTER TABLE` upgrade in `src/db/client.ts`, `ExerciseRow` / `PlanExerciseRow` types and the plan join in `src/db/repositories.ts`; update `guidelines/db_schema`. Verify with a test that opens a pre-change schema, upgrades it, keeps rows and reads 0.5, and that a fresh DB has the column.

- [x] 1.2 Add `sliderStep` to `ExerciseBlock` and `PlanInput` (`src/services/types.ts`); validate it (finite, > 0) in `validatePlanInput`; write it in `resolveExerciseId` (insert and update of the shared row) so a step-only change does not clone; return it in plan detail. Add `getExerciseSliderStep(name)` to `src/services/workout.ts`. Service tests: create stores it, step-only modify keeps the version and updates the shared row, invalid steps persist nothing, lookup by trimmed name and unknown name.

## 2. Range rules and service

- [x] 2.1 Change `sliderRange(seed, step)` in `src/utils/slider.ts` to return `{min, max, step}` (seed ± 10 steps clamped at 0, rounded to 3 decimals; unseeded or seed 0 → 0…100 step 1; invalid step → 0.5). Update U-12 and add cases (seed 100, step 2.5, seed 3, seed 0, no seed, bad step) in `__tests__/utils/tracking-timers.test.ts`, with catalogue entries.
- [x] 2.2 Use it in `buildTrackingSet` (`src/services/tracking.ts`) and add `sliderStep` to `TrackingSet` (`src/services/types.ts`). Service tests: seeded and unseeded set bounds and step, a custom step on the exercise.

## 3. Tracking UI

- [x] 3.1 Pass `{min, max, step}` through `src/app/workouts/tracking/[planId].tsx` (recompute with the exercise's step) and `src/components/tracking-exercise.tsx`; in `src/components/tracking-set-row.tsx` drop `WEIGHT_STEP` and use the range's step. Screen/component tests: typed weight inside, outside (135…145), 0 (0…100, step 1) and cascade ranges, per the delta spec.
- [x] 3.2 Enlarge the slider thumb's grab area in `tracking-set-row.tsx`. Verify on the emulator (drag started slightly off the thumb) and that lint, `npx tsc --noEmit` and `npm test` pass.

- [x] 3.3 Add the "Slider step" field to the exercise row in the create and edit forms (`src/utils/plan-draft.ts` draft + conversion, `src/components/exercise-row.tsx`, create and edit screens): default "0.5", prefilled from the plan on edit, prefilled by `getExerciseSliderStep` when the name is committed unless the user edited the field. Component/screen tests for every scenario of the progress-and-navigation delta, with catalogue entries.

## 4. Docs

- [x] 4.1 Update `guidelines/SPEC-LLM-v2.md` (§1.2 Exercise columns, R-CREATE-1, R-EDIT-1, R-PLAN-VALIDATE, R-PLAN-MODIFY, R-TRK-4, R-TRK-6, R-TRK-5 range wording, R-CMP-SLIDER) to match the delta specs; resolve any known-bug or catalogue entries that mention ± 50 %.
