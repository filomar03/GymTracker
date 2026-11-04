## 0. Service layer: sets written when consumed

- [ ] 0.1 In `src/services/tracking.ts`: stop creating `SessionSet` rows in `startSession`; add the ordered insert `recordSet` (position, set index, reps, weight; refuse gaps, earlier-exercise gaps, duplicates, out-of-range indexes, invalid values) and `completeSession(sessionId, weights?)` filling the missing sets with 0 reps (supplied weight, else seed, else 0) before ending, in one transaction. Tests in `__tests__/services/` for every scenario of the service-layer delta, with catalogue entries; update the existing start/complete tests that assume pre-created sets.
- [ ] 0.2 Add `stored` (and stored reps / weight) to `TrackingSet` in `src/services/types.ts` and fill it in `getTrackingState`; test stored and unstored sets, and a resume read.
- [ ] 0.3 Check readers of completed sessions for 0-rep sets and fewer-than-planned sets (history/seed lookups, graphs, replay, day summaries); fix or document what skews, with tests.

## 1. Pure helpers

- [ ] 1.1 Add `isCompleted(timer)` (done, skipped or ringing) and `firstOpenSet(row)` (first set not completed, else the last index) to `src/utils/tracking-timers.ts`. Unit tests in `__tests__/utils/tracking-timers.test.ts` for each status and for all-over / none-over rows, with catalogue entries.

## 2. Components

- [ ] 2.1 Add a `readOnly` prop to `src/components/tracking-set-row.tsx`: reps buttons and the weight label ignore presses and the slider is disabled; values stay visible. Component tests: read-only ignores input, editable still works.
- [ ] 2.2 Add `src/components/set-carousel.tsx` (reanimated horizontal slide + fade, direction-aware, ~250 ms, only the shown child mounted) and render it in `src/components/tracking-exercise.tsx` with the "Set k / n" header and the previous / next arrows (labelled, disabled at the ends); the feedback field stays below. Component tests for the header text, disabled arrows at both ends, and arrow navigation (jest reanimated mock, no timing dependence).

## 3. Screen behavior

- [ ] 3.0 In `src/hooks/use-tracking-session.ts`: keep pending `{reps, weight}` for unstored sets (edits and the weight cascade touch only this state); on load rebuild timers from stored sets (stored = done, others idle); call `recordSet` when a timer is skipped or reaches zero; the Complete prompt counts unstored sets and calls `completeSession` with the pending weights; the home Resume/Complete path calls it without weights. Hook/screen tests: edits not stored before the timer, skip stores, resume after restart, early completion writes 0 reps, home completion stores seeds.
- [ ] 3.1 In `src/app/workouts/tracking/[planId].tsx` (or `src/hooks/use-tracking-session.ts` if it needs timer events) keep `shownSet` per exercise, initialised with `firstOpenSet` when the session loads, pass `readOnly` from `isCompleted`, and auto-advance when the shown set's timer becomes `skipped` or `done` (not on `ringing`, not on the last set, not when another set is shown). Screen tests for every scenario of the delta spec (start on set 1, arrows, skip advances, ringing waits for stop, last set stays, viewing another set, stepping ahead keeps timer locked, completed set read-only, resume opens on the first open set) in `__tests__/screens/tracking-timers.test.tsx` / `tracking-values.test.tsx`; turn the "completed sets stay editable" test into a test that the completed set ignores input (the delta keeps that scenario name with the reversed outcome so archive accepts it). Catalogue entries for all.
- [ ] 3.2 Run lint, `npx tsc --noEmit` and `npm test`; walk the screen on the emulator (slide direction, slider unaffected by the arrows, card height).

## 4. Docs

- [ ] 4.1 Update `guidelines/SPEC-LLM-v2.md`: R-TRK-2 (one set at a time), R-TRK-3 / R-TRK-10 (completed sets read-only), a new rule for the carousel and auto-advance, and a limitation note on restart (R-TRK-12); also R-SES-START, R-DB-WEIGHT, R-SES-RECORD, R-SES-COMPLETE, R-TRK-10, R-TRK-12 (drop the restart limitation), R-TRK-14 and R-HOME-7 completion; check the test catalogue and known bugs for entries that assume stacked or always-editable sets.
