# Proposal

## Why

The programmes the user follows prescribe a RIR (reps in reserve) for every exercise next to sets, reps and rest (`workouts/*.md`), but a plan cannot store it. So the target is lost when the plan is entered, and it cannot be shown while lifting, which is exactly when it guides how hard to push a set.

## What Changes

- `WorkoutExercise` gains a column `rir` (INTEGER, NOT NULL): the exercise's RIR target in that plan version, an integer from 0 to 5. Existing databases are upgraded in place, and every existing plan exercise gets **2**. That default is an assumption the user has not confirmed yet; see design.md.
- Plan create and modify require a RIR target on every exercise and reject, persisting nothing, a value that is not an integer from 0 to 5 (R-PLAN-VALIDATE). A blank field is rejected, not read as 0.
- RIR is part of the exercise list, like sets, reps and rest: changing only an exercise's RIR target in Edit saves a **new plan version** (modify-as-clone, R-PLAN-MODIFY), and past sessions stay on the version with the old target. Reactivating an archived version clones its RIR targets with it (R-PLAN-REACTIVATE).
- **Create / Edit** (R-CREATE-1, R-EDIT-1): each exercise row gains a "RIR" number field between Reps and Rest. It starts empty on a new row like sets, reps and rest, and Edit prefills it from the plan.
- **View** (R-VIEW-1): each exercise block reads `"<n> sets · <n> reps · RIR <n> · rest <n> s"`.
- **Tracking** (R-TRK-3): the shown set shows the exercise's target as `"RIR <n>"` next to its reps control. It is the same value for every set of the exercise and is display-only.
- Specs: SPEC-LLM-v2.md §1.2, R-PLAN-VALIDATE, R-PLAN-MODIFY, R-CREATE-1, R-EDIT-1, R-VIEW-1 and R-TRK-3 are updated, and so is `guidelines/db_schema`.

Out of scope: a RIR range such as "1–2" (the programme files use ranges; one integer is stored), recording the RIR actually reached per set, RIR in Replay, Graphs or the session detail, and renaming exercises in place, which will be a separate change.

## Capabilities

### New Capabilities

### Modified Capabilities
- `service-layer`: plan exercises carry a RIR target. Create and modify validate it, a RIR change clones, existing databases are upgraded, and plan detail and tracking view models report it.
- `progress-and-navigation`: the create and edit forms gain the RIR field with its validation, and the view screen shows the target.
- `session-tracking`: the tracking screen shows the RIR target next to the shown set's reps.

## Impact

- `src/db/schema.ts` (column and a new `UPGRADES` step), `src/db/types.ts` (`WorkoutExerciseRow.rir`), `src/db/repositories.ts` (the plan join already selects `we.*`).
- `src/services/types.ts` (`ExerciseBlock.rir`, `TrackingSet.targetRir`), `src/services/workout.ts` (validation, insert, `sameExerciseList`, the reactivate clone, `toExerciseBlock`), `src/services/tracking.ts` (`buildTrackingSet`).
- `src/utils/plan-draft.ts`, `src/components/exercise-row.tsx`, `src/app/workouts/edit/[planId].tsx`, `src/components/exercise-block.tsx`, `src/components/tracking-set-row.tsx`, `src/components/tracking-exercise.tsx`, `src/app/workouts/tracking/[planId].tsx`.
- Tests: schema upgrade, create and modify validation, clone on a RIR change, reactivate, form mapping, the create, edit, view and tracking screens, the `ex()` factory default, and catalogue entries.
- `guidelines/SPEC-LLM-v2.md`, `guidelines/db_schema`.
