# Design

## Context

See proposal.md for the motivation and specs/ for the behaviour. This section covers only the code the approach depends on.

- **Timer gating:** gating is one pure function, `canActOn(timers, e, i)` in `src/utils/tracking-timers.ts`. It checks three things: the timer is idle, no timer anywhere is running or ringing, and every timer of earlier exercises plus earlier timers of the same exercise is done or skipped. The screen and `use-tracking-session.ts` (`handleTimerStart` / `handleTimerSkip`) only call it.
- **Service order:** `recordSet` in `src/services/tracking.ts` enforces two checks: the earlier sets of the exercise are stored, and so is every set of earlier exercises (the error is `Exercise N must be finished before exercise M`). `completeSession` already inserts every missing set of every exercise in plan and set order, so gaps left by out-of-order exercises are filled correctly.
- **Completion:** completing from the tracking screen (`finish`) already passes the weight shown for every set and stores unstored sets with 0 reps. A running timer's set is unstored, so it already gets 0 reps. `handleComplete` counts unstored sets the same way. The behaviour exists today; this change only states it in the spec and adds a test.
- **Timer view:** `RestTimer` (`src/components/rest-timer.tsx`) renders the running state as `StatusBadge`, a non-interactive `View` with `accessibilityRole="image"` labelled "Resting".
- **Feedback:** the field is a `FilledInput` in `src/components/tracking-exercise.tsx`. It commits on `onEndEditing` (`commitFeedback`) and has a clear `IconButton`.
- **Weight label:** the label in `src/components/tracking-set-row.tsx` uses `Type.subheading` (18/600) at width `Spacing.six + Spacing.three` (80). The reps label uses the same type. TH-01 forbids numeric `fontSize` outside `src/constants/theme.ts`.
- **Replay line:** read-only Replay writes each set as `Set k · r reps · w kg` (`replay-view.tsx`).

## Goals / Non-Goals

**Goals:**
- Keep gating in one pure function and the service as the authority on order, so the UI and the service rules move together.
- Reset is a pure timer transition that writes nothing.

**Non-Goals:**
- Running several timers at once. One running or ringing timer per session remains the rule (user decision).
- Changing what Skip means. It skips the rest and stores the reps shown (user decision).
- Showing "Skipped" anywhere other than read-only Replay. Graphs already ignore 0-rep sets, and Day and Home show no per-set data.
- A new database column or a "skipped" flag. Zero reps is the skipped marker, as R-SES-COMPLETE already defines.

## Decisions

### D1. `canActOn` drops the cross-exercise clause

New rule: the timer is idle, no timer is running or ringing, and `timers[e].slice(0, i).every(isOver)`. The `timers.slice(0, e)` check goes, and the doc comment changes to "in order within each exercise".

- *Alternative:* a per-exercise running check. Rejected by the user, who wants one alarm at a time.

### D2. `recordSet` drops the earlier-exercises check

Remove the `exercises.slice(0, position - 1)` loop and its error message, and keep the in-exercise gap check. Nothing else reads that ordering:

- `getTrackingState` reports `stored` per set.
- `timersFromState` maps stored sets to done.
- `firstOpenSet` works per exercise.

Resuming an interleaved session therefore opens each block on its own first open set with no further change.

### D3. Reset: `handleTimerReset(e, i)` and a long-press on the running badge

- **Hook:** if `timers[e][i]` is `running`, set it to `{ status: "idle" }` via `setTimers` (not `advanceTimers`, so no block slide). Write nothing. The set's on-screen values stay in `loaded`. The `shownValuesCache` entry only matters for running sets (`withRunningValues`), so an idle set left and re-entered shows its seed again, as any idle set does (R-TRK-10).
- **View:**
  - `RestTimer` gets `onReset?: () => void`.
  - The running badge becomes a `Pressable` with `onLongPress={onReset}`, `delayLongPress={1000}` and no `onPress`.
  - It has `accessibilityRole="button"`, label "Resting", hint "Hold to reset the rest timer", and an `accessibilityActions` entry `longpress` with the label "Reset rest timer", so screen readers can trigger it.
  - Done and skipped badges stay non-interactive images.
  - The interval stops on its own: `anyRunning` becomes false.
- *Alternative:* a separate reset icon button. Rejected because the user asked for the hold gesture, and an extra button would crowd the row.
- *Alternative:* resetting a ringing timer as well. Rejected because ringing means the set is already recorded (R-TRK-10), so resetting it would need a delete in the service.

### D4. Feedback lock is derived, with a commit on the transition

- `TrackingExercise` gets `feedbackLocked: boolean`, computed by the screen as `timers[e].every(isCompleted)` (ringing counts, since the set is recorded).
- When locked:
  - The `FilledInput` gets `editable={false}` and a secondary text colour.
  - The clear button is not rendered.
  - An empty locked field shows its placeholder.
- In the hook, an effect watches the per-exercise "all completed" flags. On a false → true transition for exercise `e`, it calls `commitFeedback(e)` so text typed while the timer ran is recorded. Going non-editable while focused may not fire `onEndEditing`.
- The write is idempotent: it is the same text the field holds. On load, already-locked exercises do not commit, because their transition happened before.
- *Alternative:* blur the input on lock. Rejected because blur alone does not guarantee `onEndEditing` on every platform, and the explicit commit is simpler to test.

### D5. Weight figure style as a theme token

Add `Type.figure = { fontSize: 22, fontWeight: 700, lineHeight: 28 }` to `src/constants/theme.ts`, with a comment saying it is for "a number read at a glance (the tracking weight)".

`weightLabel` and `typedWeight` widen to `Spacing.six + Spacing.four` (88) so `102.125` fits at 22 px with tabular numbers. `weightLabel` uses `...Type.figure`. The reps label keeps `Type.subheading`.

- *Alternative:* reuse `Type.heading` (26). Rejected as more than "a bit bigger", and it would not fit three decimals in the row next to the slider on a narrow phone.

### D6. Replay "Skipped" line

In read-only Replay, `set.reps === 0` renders `Set k · Skipped`, otherwise the existing line. Edit mode is untouched.

The accessible text is the visible text, so tests query `"Set 2 · Skipped"`. C-R01's "0 kg for 0" stays true for a set with at least 1 rep.

### D7. Spec and docs in the same change

Update `guidelines/SPEC-LLM-v2.md`:

- R-SES-RECORD: drop "every set of the exercises before it".
- R-TRK-8: order within the exercise.
- R-TRK-9 / R-CMP-TIMER: the running badge hold resets.
- R-TRK-10: the reset exception.
- R-TRK-13: the lock.
- R-TRK-14: the running timer counts as unrecorded.
- R-TRK-15: "stepped to ahead keeps its timer locked" now means within the exercise.
- R-CMP-SLIDER: the figure size.
- R-SESS-2: the "Skipped" line.
- §3.6 Known limitations: none added.

`guidelines/db_schema` does not change.

## Risks / Trade-offs

- **Out-of-order data in old assumptions.** Some code might assume "stored sets form a prefix of the whole session". → `getTrackingState`, `completeSession`, `firstOpenSet` and the seed and history reads all work per exercise or per set. The test suite (SS-23, UI-T11, UI-TT15) is updated to cover interleaving, and random sequences only use legal calls.
- **An accidental hold resets a running timer.** → One second is long enough to be deliberate. Nothing is lost, because the set was not recorded yet and its values stay on screen.
- **Locking the feedback removes in-session corrections.** → Replay edits feedback (R-SESS-4), including for the session in progress via the Resume card's Edit (change `edit-in-progress-session`).
- **"Skipped" hides a weight that was stored** (the seed or the weight shown). → That is intentional, since the set was not lifted. Edit mode still reveals and corrects it.

## Migration Plan

No data migration. Existing sessions stored in plan order remain valid, and 0-rep sets recorded before this change now read "Skipped". To roll back, revert the commit. Interleaved sessions recorded meanwhile stay readable by the old code: it never re-validates stored rows, and `completeSession` fills by set.
