# Design

## Context

`sliderRange(seed)` (`src/utils/slider.ts`) returns seed ± 50 % or 0…100; the step is the constant `WEIGHT_STEP = 0.5` in `tracking-set-row.tsx`. Ranges are computed in two places: `buildTrackingSet` in the service (`sliderMin/sliderMax`) and the tracking screen, which recomputes `sliderRange(loaded.seeds[e][i])` after typed weights re-centre a seed (R-LAYER-3). The schema is `CREATE TABLE IF NOT EXISTS` only: there is no migration mechanism, so a new column needs one. `Exercise` rows are shared by name across plans (R-DB-EXERCISE). The slider is `@react-native-community/slider`, a 40-high native slider.

## Goals / Non-Goals

**Goals:**
- A per-exercise "Slider step" input in the plan create/edit forms: default 0.5 for a new name, prefilled from the `Exercise` row for an existing name.
- Per-exercise step stored in `Exercise.slider_step`, default 0.5, upgrading existing databases.
- Range = seed ± 10 steps (clamped at 0); unseeded = 0…100 step 1.
- Thumb that is easier to grab.

**Non-Goals:**
- No step editing outside the plan create/edit forms; no import/seed-file change.
- The 10-step count is a constant, not configurable.

## Decisions

- **`sliderRange(seed, step)` returns `{min, max, step}`.** One pure function owns both rules, used by service and screen, so they cannot diverge. Unseeded (`seed <= 0`) ignores `step` and returns `{0, 100, 1}`. Seeded: `min = max(0, seed − 10·step)`, `max = seed + 10·step`. Results are rounded to 3 decimals to avoid float noise (R-DB-WEIGHT precedent). Alternative: a separate step helper: rejected, the three values always travel together.
- **Seed off the step grid.** A seed of 82.3 with step 0.5 is not a multiple of the step; the native slider snaps from `min`, so the thumb shows the nearest grid value and the label shows the live value only once dragged. Accepted: `min` is anchored on the seed, so grid points are `seed + k·step`, which includes the seed itself while it is above the clamp. When clamped at 0 the grid starts at 0 and the seed may be off-grid; the thumb position is clamped/snapped by the native control.
- **Step flows with the set.** `TrackingSet` gains `sliderStep`; `TrackingExerciseSet.range` becomes `{min, max, step}`, and `TrackingSetRow` takes the step from it instead of the constant. The service reads the step from the plan exercise row (`PlanExerciseRow` gains `slider_step` from the `Exercise` join). `TrackingExercise` also carries the exercise's stored `sliderStep`: a set without a seed has step 1 in its view model, so the screen and `weightChange` / `initialSeed` take the exercise's step when a typed weight seeds such a set (the cascade at 140 must give 135…145 in steps of 0.5, not 130…150 in steps of 1).
- **Migration in `getDb()`.** After the idempotent `SCHEMA`, check `PRAGMA table_info(Exercise)` and `ALTER TABLE Exercise ADD COLUMN slider_step REAL NOT NULL DEFAULT 0.5` if absent; `schema.ts` also declares the column for fresh databases. Alternatives: `PRAGMA user_version` migrations (heavier than one column needs); recreate table (risky with foreign keys).
- **Thumb size and grab area.** In slider 5.2.1 `style` goes on a wrapper `View`; the native control measures its own height (~18 dp on Android, touches only inside it; iOS tracks only from the thumb), so a style height never enlarges what can be touched (checked on the emulator: a press on the edge of a bigger thumb, outside that band, did nothing). Instead the row's slider is a 56 dp box with a gesture-handler pan over it (`activeOffsetX` ±10, `failOffsetY` ±10, as the graphs' drag, so vertical swipes still scroll); the native slider under it has `pointerEvents="none"` and only shows the value, with `thumbSize` 28. The finger's x maps to a value with `sliderValueAt` (`src/utils/slider.ts`), which mirrors the native grid (`ceil((max − min) / step)` positions, the last one `max`) and a track inset of 16 dp on Android (the SeekBar's padding, measured) and half the thumb on iOS. A cancelled drag records nothing. The native control's own events stay wired, so accessibility adjustments still report. Lost: Android's tap-to-jump without dragging. Alternatives: patching the native measure (Android only, re-done on every upgrade); a visual-only thumb (does not meet the requirement).

- **Step travels on `ExerciseBlock`.** `ExerciseBlock.sliderStep` is required in output (plan detail, edit prefill) and in `PlanInput`; `resolveExerciseId` writes it on insert and updates the shared row when it differs, as it does for tips. Because the exercise list comparison for modify-as-clone only looks at names, sets, reps, rest and order, a step-only change falls in the "tips only" branch: no clone. Alternative (clone on step change): rejected, the step is a property of the shared exercise, not of a plan version.
- **Draft and form.** `plan-draft.ts` holds the step as a string (default "0.5") like the other numeric fields and parses it in the plan conversion; invalid values produce the validation message through the service. The form tracks whether the user has edited the step field per row.
- **Name lookup.** A new service read `getExerciseSliderStep(name)` (trimmed name, `Exercise` table, lowest id like `resolveExerciseId`) returns the stored step or `undefined`. The row calls it when the name field is committed (blur / submit), not per keystroke, and sets the step only if the user has not edited it. The screens call it through the service layer (R-LAYER-2), not the repositories.
- **Edit screen.** Rows are prefilled from the plan's `ExerciseBlock.sliderStep`; the lookup only runs when the user changes a row's name.

## Risks / Trade-offs

- [Seed far outside the old ±50 % comfort, e.g. a one-off 200 then back to 80] → the range follows the seed (last session), as before; typing re-centres.
- [Step ≤ 0 or non-finite in the DB] → `sliderRange` falls back to 0.5 for such values.
- [Editing a step in one plan changes it in every plan sharing the exercise] → same as tips (R-DB-EXERCISE); accepted.
- [Prefill overwrites what the user meant] → only when the step field is untouched.
- [Thumb enlargement not honoured natively] → decided on the emulator; task includes a check.
- [Android/iOS thumb APIs differ] → keep the change style-only to stay cross-platform.

## Migration Plan

Additive column with a default; runs on first `getDb()` of the upgraded app. Rollback: the column is ignored by older code, nothing to undo.
