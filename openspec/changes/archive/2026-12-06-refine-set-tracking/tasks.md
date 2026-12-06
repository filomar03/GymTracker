# Tasks

## 1. Spec source of truth

- [x] 1.1 Update `guidelines/SPEC-LLM-v2.md` per design D7:
  - R-SES-RECORD
  - R-TRK-8, R-TRK-9 / R-CMP-TIMER, R-TRK-10, R-TRK-13, R-TRK-14, R-TRK-15
  - R-CMP-SLIDER
  - R-SESS-2

  Verify by re-reading each rule against this change's `specs/` and confirming that `guidelines/db_schema` needs no edit.

## 2. Per-exercise order (D1, D2)

- [x] 2.1 In `recordSet` (`src/services/tracking.ts`), drop the earlier-exercises check and update the doc comment. In `__tests__/services/tracking-lifecycle.test.ts`, turn the SS-23 case "an exercise is refused while an earlier one has an unstored set" into "a set of a later exercise is accepted while an earlier exercise has unstored sets". Add **SS-28**: interleaved inserts (E1S1, E2S1, E1S2) are all stored, and `completeSession` then fills only the rest with 0 reps, in order. Update SS-23's catalogue text. Verify that `npm test -- tracking-lifecycle` passes.
- [x] 2.2 In `canActOn` (`src/utils/tracking-timers.ts`), drop the earlier-exercises clause and update the doc comment. Rewrite U-09's "earlier exercise or earlier set blocks" case: only an earlier set of the same exercise blocks, and an unfinished earlier exercise does not. Update U-09 in the catalogue. Verify that `npm test -- tracking-timers` passes for both the unit and the screen suites.
- [x] 2.3 Rewrite UI-TT01's "timers follow screen order across sets and exercises" in `__tests__/screens/tracking-timers.test.tsx`: within an exercise, order holds; exercise 2's set 1 is startable while exercise 1 is open; one running timer still blocks every exercise. Add **UI-TT16**: interleave A1 skip, B1 skip, A2 start, then leave and resume. Each block opens on its own first open set, and Complete stores the rest with 0 reps. Update UI-TT01, UI-T09 and UI-T11 catalogue wording where it says "across exercises". Verify that `npm test -- tracking` passes.

## 3. Reset a running timer by holding its badge (D3)

- [x] 3.1 Add `onReset` to `RestTimer`. The running badge becomes a `Pressable`: long-press of 1000 ms, button role, label "Resting", hint "Hold to reset the rest timer", and a `longpress` accessibility action "Reset rest timer". Done and skipped badges stay images. Add **C-T07**: holding the running badge calls `onReset`, a press does not, and done and skipped badges have no long-press. Verify that `npm test -- rest-timer` passes.
- [x] 3.2 Add `handleTimerReset(e, i)` in `use-tracking-session.ts`: running → idle via `setTimers`, no write, no block slide. Wire it through `TrackingExercise` / `tracking-set-row` to `RestTimer`. Add **UI-TT17**:
  - Holding a running timer's badge brings back Skip and Rest with the full time.
  - Nothing is written (`recordWrites`), and the reps and weight stay editable.
  - Another exercise's timer can then start.
  - A tap on the badge leaves it running.

  Verify that `npm test -- tracking-timers` passes.

## 4. Feedback view-only once the exercise is done (D4)

- [x] 4.1 Pass `feedbackLocked` (every timer of the exercise completed) to `TrackingExercise`. When locked, the field is `editable={false}`, in the secondary text colour, and has no clear button. In the hook, commit an exercise's feedback on its false → true transition, not on load. Add **UI-T12**:
  - Skipping the last timer of an exercise locks its field and hides its clear button, while the other exercise stays editable.
  - Text typed before the last timer reaches zero is recorded (`sessionFeedback`).
  - Resuming a session with a fully recorded exercise shows its field locked.

  Update the R-TRK-13 catalogue entries (UI-T*) that type into a field after its exercise is done, if any. Verify that `npm test -- tracking-values` passes.

## 5. Completion with a running timer (spec only, behaviour exists)

- [x] 5.1 Add **UI-TT18**: with set 2's timer running at 8 reps and 60 shown, Complete asks about the unrecorded sets, counting set 2. Confirming stores set 2 with 0 reps at 60 and ends the session. Verify that `npm test -- tracking-timers` passes. If it fails, fix `handleComplete` / `finish` per R-TRK-14 before continuing.

## 6. Weight figure on the tracking screen (D5)

- [x] 6.1 Add `Type.figure` (22/700/28) to `src/constants/theme.ts`. Use it for `weightLabel`, and widen `weightLabel` and `typedWeight` to `Spacing.six + Spacing.four`. Add **C-S09**: the weight label's font size is greater than the reps label's, and `102.125` renders on one line (`numberOfLines` or no wrap). Verify that `npm test -- tracking-set-row theme-literals` passes.

## 7. "Skipped" in Replay (D6)

- [x] 7.1 In `replay-view.tsx`, render a read-only set with 0 reps as `Set k · Skipped`; edit mode is unchanged. Update C-R01: `0 kg` applies to sets with at least 1 rep. Add **C-R12**: a 0-rep set reads "Set 2 · Skipped", without "0 reps" or its weight; Edit shows its reps field at 0; saving 6 reps shows the normal line. Check UI-SD and UI-TT15 assertions that expect "0 reps" text in Replay and update them. Verify that `npm test -- replay-view session-detail` passes.

## 8. Integration checks

- [x] 8.1 Run `npm run lint`, `npx tsc --noEmit`, `npm test` and `npm run test:coverage`. All must pass, including the catalogue, known-bugs, rule-coverage and theme-literals meta tests. Report any failure.
- [x] 8.2 Run `openspec validate refine-set-tracking --strict` and confirm it is valid.
