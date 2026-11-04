# Proposal

## Why

The tracking slider spans seed ± 50 %, so a heavy exercise (seed 100) gets a 100-unit range with a 0.5 step: 200 positions on a short track, impossible to land on precisely. A light one gets almost no range. The step should belong to the exercise, and the range should be a fixed number of steps around the seed. The thumb is also hard to grab, so drags often fail to start.

## What Changes

- `Exercise` gains a column `slider_step` (REAL, NOT NULL, default 0.5): the granularity of that exercise's weight slider, in weight units. Existing databases are migrated in place; existing rows get 0.5.
- With history, a set's slider spans `seed − 10 × step … seed + 10 × step` (lower bound clamped at 0), so it always has at most 20 steps. The ± 50 % rule is dropped.
- Without a seed (no history, or seed 0) the slider keeps 0 … 100, but with a step of 1 instead of 0.5, regardless of `slider_step`.
- A typed weight outside the current range still becomes the new seed and re-centres the range, now by the new rule.
- The slider's thumb has a larger touch target so a drag starts easily.
- The plan create and edit forms gain a "Slider step" field on each exercise row. For a new exercise name it starts at 0.5 and is editable; for a name that already exists it is prefilled from `Exercise.slider_step` (matched by trimmed name, refreshed when the name is committed, never overwriting a value the user typed). The edit screen prefills each row from its own exercise.
- Saving writes the step to the shared `Exercise` row, like tips: a step-only change creates no new plan version and applies to every plan using that exercise. A step that is blank, non-numeric or ≤ 0 is rejected and nothing is saved.
- Specs: SPEC-LLM-v2.md R-TRK-4 / R-TRK-6, R-CREATE-1, R-EDIT-1, R-PLAN-VALIDATE, R-PLAN-MODIFY, the DB table in §1 and `guidelines/db_schema` are updated.

## Capabilities

### New Capabilities

### Modified Capabilities
- `session-tracking`: slider range and step rules (seeded vs. unseeded), typed-weight re-centring, thumb size.
- `service-layer`: exercises carry a slider step; plan create/modify accept and validate it; a read returns the stored step for an exercise name; tracking view models expose each set's slider bounds and step.
- `progress-and-navigation`: the create and edit forms gain the per-exercise slider step field with its prefill rules.

## Impact

- `src/db/schema.ts` (column + in-place migration), `src/db/types.ts`, `src/db/repositories.ts` (exercise rows carry the step).
- `src/utils/slider.ts`, `src/services/tracking.ts`, `src/services/types.ts` (`TrackingSet.sliderStep`).
- `src/utils/plan-draft.ts`, `src/components/exercise-row.tsx`, `src/components/exercise-block.tsx`, `src/services/workout.ts` (`ExerciseBlock.sliderStep`, validation, save, name lookup), the create and edit screens.
- `src/app/workouts/tracking/[planId].tsx`, `src/components/tracking-exercise.tsx`, `src/components/tracking-set-row.tsx` (step prop, bigger thumb).
- Tests: slider util (U-12), tracking service, tracking screen, schema/migration; catalogue entries.
- `guidelines/SPEC-LLM-v2.md`, `guidelines/db_schema`.
