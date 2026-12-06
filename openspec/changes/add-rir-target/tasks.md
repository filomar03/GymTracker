# Tasks

## 1. Data model

- [x] 1.1 Confirm the default RIR for upgraded rows with the user (design.md Open Questions; assumed 2), then add `rir INTEGER NOT NULL DEFAULT <it>` to `WorkoutExercise` in `SCHEMA` and a guarded `UPGRADES` step (`pragma_table_info('WorkoutExercise')`) in `src/db/schema.ts`, and `rir: number` to `WorkoutExerciseRow` in `src/db/types.ts`. Update `guidelines/db_schema` (`rir integer [not null, default: 2, note: 'RIR target, integer 0..5']`). Add the column to DB-S03's NOT NULL table, and add DB-S10 (a pre-change database upgrades in place, every plan exercise reads 2, other rows are unchanged, a second run is a no-op) and DB-S11 (a fresh database has the column with the same default) to `__tests__/db/schema.test.ts` and the catalogue. Verify with `npm test -- schema`.

## 2. Service layer

- [x] 2.1 Add the required `rir: number` to `ExerciseBlock` in `src/services/types.ts` and `rir: 2` to `ex()` in `test/factories.ts`. In `src/services/workout.ts`, validate it in `validatePlanInput` (an integer 0..5, a message naming the exercise), write it in `insertPlanExercises`, compare it in `sameExerciseList`, copy it in the reactivate clone loop, and return it from `toExerciseBlock`. Tests, with catalogue entries: SV-20 (stored and reported, 0 and 5 accepted), SV-21 (`-1`, `6`, `1.5`, `NaN`, `null`, `undefined` and `"2"` rejected on create, naming the exercise, nothing written), SM-15 (a RIR-only change clones, the original keeps its RIR and its session), SM-16 (an invalid RIR on modify changes nothing), SR-02 extended to RIR, and SV-22 (two plans sharing an exercise keep their own RIR). Verify with `npm test -- services`.
- [x] 2.2 Add `targetRir: number` to `TrackingSet` and fill it in `buildTrackingSet` (`src/services/tracking.ts`) from the plan exercise. Add a test (every set of an exercise reports its plan's RIR, and a clone with another RIR reports the clone's) with a catalogue entry. Verify with `npm test -- tracking`.

## 3. Create and edit forms

- [x] 3.1 In `src/utils/plan-draft.ts`, add `rir: string` to `DraftExercise` (blank in `blankExercise`) and map it in `draftToPlanInput`, where blank text gives `NaN` and not 0 (a shared `parseRequiredNumber` helper, with `parseSliderStep` built on it). Extend C-F02 (`__tests__/components/plan-form.test.tsx`) and the plan-form boundary tests (`__tests__/boundary/plan-form-input.test.tsx`, new B-09: blank, `abc`, `1.5`, `-1` and `6` RIR rejected with the service message, `" 2 "` gives 2). Verify with `npm test -- plan-form`.
- [x] 3.2 Add the "RIR" `NumberField` between Reps and Rest in `src/components/exercise-row.tsx`, and prefill it with `String(ex.rir)` in `src/app/workouts/edit/[planId].tsx`. Screen tests, with catalogue entries: UI-C10 (a RIR typed on create is stored, and an invalid one shows "Could not save plan" and persists nothing), UI-E01 extended to RIR, and UI-E10 (a RIR-only save clones and hides the old version; a cleared RIR is rejected and creates no clone). Verify with `npm test -- create edit`.

## 4. View and tracking screens

- [x] 4.1 Render `"<n> sets · <n> reps · RIR <n> · rest <n> s"` in `src/components/exercise-block.tsx`. Update `__tests__/components/exercise-block-wording.test.tsx` (the singular forms keep working) and UI-V01 in `__tests__/screens/view.test.tsx` (an archived version shows its own RIR). Verify with `npm test -- exercise-block view`.
- [x] 4.2 Pass `targetRir` through `src/app/workouts/tracking/[planId].tsx` (on `TrackingExerciseSet`) and `src/components/tracking-exercise.tsx`, and render `"RIR <n>"` in the reps header of `src/components/tracking-set-row.tsx` (secondary colour, `Type.label`, shown when read-only too). Extend C-S01 or add C-S10 (the label, and its presence on a read-only row) and UI-T03 or add a UI-T entry (stepping to set 3 still shows the same RIR), with catalogue entries. Verify with `npm test -- tracking`.

## 5. Spec documents

- [x] 5.1 Update `guidelines/SPEC-LLM-v2.md` to match the delta specs: §1.2 (`WorkoutExercise` with `rir`, plus a new rule R-DB-RIR: an integer 0..5 on the plan exercise, versioned, with existing rows upgraded to the default), R-PLAN-VALIDATE (RIR not an integer from 0 to 5), R-PLAN-MODIFY (RIR in the list of changes that clone), R-CREATE-1 (the RIR field, starting empty), R-EDIT-1 (prefilled), R-VIEW-1 (the new line) and R-TRK-3 (`"RIR <n>"` by the reps). Verify with `npm test -- meta` (rule coverage and catalogue checks) and `openspec validate add-rir-target`.

## 6. Integration

- [x] 6.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`, and report any failure. Then back up the phone database (`~/Ai/projects/GymTracker-backups`), install on the emulator, and check that existing plans read RIR 2 in View and Tracking and that the five-field form row fits a narrow screen.
  - Done 2026-12-06: lint, typecheck and the suite (1497 tests) pass. On the emulator the upgrade ran on first open (all 40 plan exercises read RIR 2), View shows "… · RIR 2 · …" and Tracking "RIR 2" by the reps. The five-field row fits at 411 dp; at 360 dp (density 480) the fields still fit, but "Slider step" wraps to two lines and its input sits lower than the others (the design's accepted risk; shortening it to "Step" is left for a follow-up). The phone was not attached, so nothing was installed on it and its database was not backed up: back it up before installing this build.
