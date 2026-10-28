# Tasks

## 1. Services: every set holds a weight

- [x] 1.1 In `src/services/tracking.ts` and `src/services/types.ts`: `startSession` inserts each set's seed (R-SES-SEED, 0 included) or 0; drop every weight filter (`IS NOT NULL` / `> 0`) from history and seed queries; `getTrackingState` reads the stored weight and returns `hasHistory`, `seed` and slider bounds for every set (`sliderRange(seed ?? 0)`); `TrackingSet.weight` and replay set weights are `number`; keep `roundWeight` in `updateSet`. Verify: `npx tsc --noEmit` reports no errors in `src/services`; `grep -rn "IS NOT NULL\|weight > 0\|weight: null" src/services` is empty.
- [x] 1.2 Update `guidelines/SPEC-LLM.md` (§ data model note on `SessionSet.weight`, R-SES-START, R-SES-SEED, R-SES-RECORD, R-SES-HISTORY, the `TrackingState` / `SessionReplay` types, §9 limitation about NULL weights), `guidelines/SPEC.md` and `guidelines/db_schema` (`weight real`, no NULL note): 0 is a recorded weight, sets start at seed or 0, 3 decimals, no migration. Verify: `grep -n -i "null" guidelines/SPEC-LLM.md guidelines/db_schema` shows no weight-related NULL; both spec files agree.

## 2. Tracking screen: slider at 0 and cascade

- [x] 2.1 `src/components/tracking-set-row.tsx`: `range` is always present; remove the text-field branch for sets without a seed (the tappable label stays). Verify: `npx tsc --noEmit` passes for the file; no `range === null` / `range ?` branches remain.
- [x] 2.2 `src/app/workouts/tracking/[programId].tsx`: `seeds` become `number[][]` (seed or 0); rewrite `handleWeightChange` per design Decision 2 (re-centre on out-of-range, cascade value and centre to every set without history below an unseeded set, write each changed set); Complete's confirmation counts only unfinished timers. Verify: `npx tsc --noEmit` and `npx expo lint` pass; `isValidSet`'s weight check is gone.
- [x] 2.3 Update R-TRK-4, R-TRK-5 (cascade replaces the text field), R-TRK-6 (0 valid) and R-TRK-14 (timers only) in `guidelines/SPEC-LLM.md` and `guidelines/SPEC.md`. Verify: both files agree with `specs/session-tracking/spec.md`.

## 3. Replay tab

- [x] 3.1 Add `formatWeight` (up to 3 decimals, trailing zeros trimmed) in a shared helper outside `src/app/`; `src/components/replay-view.tsx` shows `"<w> kg"` (`"0 kg"` for 0, no `"—"`), feedback at the bottom of the card only when non-empty, "kg" after the weight field in edit mode, draft weight `String(weight)`, and a blank weight blocks Save with an `Alert`. Verify: `npx tsc --noEmit` passes; `grep -n "—" src/components/replay-view.tsx` is empty.
- [x] 3.2 Update R-SESS-2 and R-SESS-4 in `guidelines/SPEC-LLM.md` and `guidelines/SPEC.md` (blank weight invalid; no "—"). Verify: both files agree with `specs/progress-and-navigation/spec.md`.

## 4. Graphs tab

- [x] 4.1 `src/components/progress-graph.tsx`: points `{date, average, max, own}`; y-range over both series; red max line and points drawn first, blue average on top; solid/dotted per `own` for both; enlarged points for the viewed session; tick labels via `formatWeight` + " kg"; legend (blue "Average", red "Heaviest"). Keep `aggregateHistory` in `graphs-view.tsx` producing `average` and `max` (0 weights included). Verify: `npx tsc --noEmit` and `npx expo lint` pass with no errors left anywhere.
- [x] 4.2 Update R-SESS-3 in `guidelines/SPEC-LLM.md` and `guidelines/SPEC.md` (two lines, colours, legend, kg, 0 counts). Verify: both files agree with `specs/progress-and-navigation/spec.md`.

## 5. Integration checks

- [x] 5.1 Run `npx tsc --noEmit`, `npx expo lint` and `openspec validate zero-weight-slider-and-avg-max-graph`. Verify: all pass.
- [ ] 5.2 Manual pass on a dev build: start a first-time exercise (sliders 0–100 at 0); release set 1 at 30 and see sets below follow; type 140 on set 1 and see all unseeded sets re-centre to 70–210; check a set with history is untouched by the cascade; complete with all timers done (no prompt) and with one unfinished (prompt); next session seeds 0-weight sets with a 0–100 slider; replay shows "0 kg" and feedback at the bottom; edit with a blank weight is blocked; graphs show blue and red lines with legend, solid vs dotted across versions; dark mode.
