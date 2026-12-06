# Design

## Context

See proposal.md for the motivation. Today a plan exercise (`WorkoutExercise`) holds `sets`, `reps` and `rest_secs`. These flow through:

- `PlanExerciseRow`: the join in `getPlanWithExercises` selects `we.*`, so a new column arrives without a query change.
- `ExerciseBlock`: `toExerciseBlock`, `insertPlanExercises`, `sameExerciseList` and the reactivate clone loop in `src/services/workout.ts`. The clone loop lists its columns by hand.
- `TrackingSet`: `buildTrackingSet` in `src/services/tracking.ts`.
- On the UI side, the form draft (`plan-draft.ts`, all fields as strings), `ExerciseRow` (four `NumberField`s), the edit screen's block-to-draft mapping, `ExerciseBlock` (the view line) and `TrackingSetRow` (the reps header).

The schema is `CREATE TABLE IF NOT EXISTS` plus a list of guarded `UPGRADES` (added for `Exercise.slider_step`, DB-S08/S09), so a new column needs a second upgrade step.

Other in-flight changes also touch `tracking-set-row.tsx`: `hold-skip-zero-reps`, `readonly-slider-inactive-color` and `rest-timer-final-countdown`. `estimate-duration-median` modifies the "WorkoutService returns plan view models" requirement, so this change does not modify it, and puts the view-model fields in a new requirement instead.

## Goals / Non-Goals

**Goals:**
- One stored integer per plan exercise, versioned with the plan like reps.
- The same validation for every caller (R-LAYER-2), with a blank form field rejected rather than saved as 0.
- Display on the view and tracking screens, and input on create and edit.

**Non-Goals:**
- No DB-level `CHECK` constraint. The schema has none for the other numeric rules (for example `slider_step > 0`), and the service is the guardian.
- No prefill of RIR from another plan when a name is committed, unlike the slider step. RIR belongs to the plan version, not to the shared `Exercise`.
- No change to Replay, Graphs, session detail or the home cards.

## Decisions

- **Column on `WorkoutExercise`, not on `Exercise`.** RIR is a prescription of one plan version, like reps, so it is versioned. A change clones (R-PLAN-MODIFY), and an archived version keeps the target its sessions were tracked with. The alternative was putting it on the shared `Exercise` like tips. That would make it global across plans and unversioned, and the user rejected that.
- **`rir INTEGER NOT NULL DEFAULT 2`, plus an upgrade step** `ALTER TABLE WorkoutExercise ADD COLUMN rir INTEGER NOT NULL DEFAULT 2`, guarded by `pragma_table_info('WorkoutExercise')` like the slider-step step. SQLite needs a default to add a NOT NULL column to a table that has rows. The fresh `SCHEMA` declares the same default, so a fresh and an upgraded database have the same shape, as DB-S09 already checks for `slider_step`. The service always writes the value, so the default only matters for upgraded rows. Recreating the table was rejected: it is riskier with foreign keys from `SessionExercise`, and an `ALTER` keeps the `wk_ex_id` references intact.
- **Validation in `validatePlanInput`**: `Number.isInteger(rir) && rir >= 0 && rir <= 5`, otherwise `"<label> (<name>) needs a RIR from 0 to 5"`. This rule rejects `NaN`, `undefined`, `null`, fractions and strings, as the sets and reps checks do (SV-07 style).
- **Blank field → NaN, not 0.** `Number("")` is 0, which is a valid RIR, so a blank field would silently save 0. That is the trap KB-5 records for rest. `plan-draft.ts` parses RIR as `parseSliderStep` does: trimmed blank → `NaN`, otherwise `Number(trimmed)`. The service then rejects it. One small helper, `parseRequiredNumber`, can serve both, but only RIR uses it in this change. KB-5 (rest) is not fixed here.
- **View-model shapes.** `ExerciseBlock.rir: number` is required both in input and output, as `sliderStep` is. `TrackingSet.targetRir: number` mirrors `targetReps`, so the set row needs no lookup into its exercise. A per-exercise field on `TrackingExercise` would also work, but the requirement is per shown set, and `TrackingExerciseSet` is what reaches `TrackingSetRow`.
- **Clone detection.** `sameExerciseList` adds `row.rir === block.rir`, so a RIR-only edit falls into the clone branch. The reactivate clone loop copies `rir`. Every other path inserts through `insertPlanExercises`, which writes `block.rir`.
- **Form layout.** The `RIR` field goes between Reps and Rest in the numbers row (Sets · Reps · RIR · Rest · Slider step). Five `flex: 1` fields share the row. On a 360 dp screen each is about 60 dp, enough for one or two digits, and the "Slider step" label may wrap to two lines. It starts empty on a new row, as sets, reps and rest do.
- **Tracking display.** `TrackingSetRow` gets a `targetRir` prop and renders `"RIR <n>"` in the reps header, right of the − / + group, in the secondary text colour and `Type.label`. It is outside the `readOnly` logic: it has no control. `TrackingExercise` passes it from the shown set.
- **Test factory.** `ex()` in `test/factories.ts` defaults `rir: 2`, so the existing service tests keep compiling and their plans stay valid.

## Risks / Trade-offs

- [The default of 2 is wrong for some existing exercises] → It is a starting value. The user edits each plan once, which creates a version per R-PLAN-MODIFY. That is acceptable: past sessions keep the target they were tracked with, which is 2 by assumption.
- [Five fields crowd the form row on narrow phones] → The labels may wrap. Check on the emulator and, if it is too tight, shorten "Slider step" to "Step" in a follow-up, not here.
- [Merge conflicts with the three in-flight changes in `tracking-set-row.tsx`] → The RIR label is a self-contained addition in the header. Whichever change lands second resolves a small conflict.
- [`Number()` leniency (SG-13: `"1e0"` → 1, `"0x2"` → 2)] → It behaves the same as for sets and reps. It is accepted and not re-fixed here.

## Migration Plan

The column is additive, with a default, and is added on the first `getDb()` of the upgraded app. Rollback: older code ignores the column, though a downgraded app would insert rows relying on the DB default of 2. Back up the phone database before installing (see the backup folder convention) and check that existing plans read RIR 2.

## Open Questions

- Resolved 2026-12-06: the user confirmed the default of 2 for upgraded rows (their programmes' most common target is "1–2").
