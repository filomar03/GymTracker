# Proposal

## Why

Tracking forces rest timers through the whole plan in order. A set of exercise B can't be recorded while any set of exercise A is open, which blocks supersets and any workout done out of plan order. Smaller rough edges come with it:

- Sets never performed show as "0 reps" in the session view.
- The weight is hard to read mid-workout.
- A finished exercise's feedback can still be changed by accident.
- A timer started by mistake can't be undone.

## What Changes

- **Per-exercise timer order:**
  - A rest timer can be started or skipped once the earlier timers of **its own exercise** are done or skipped. Earlier exercises no longer gate it.
  - The single-timer rule stays: no timer can be started or skipped while any timer of the session is running or ringing (R-TRK-8).
  - **BREAKING (service):** set recording drops "every set of the exercises before it must be stored". Within an exercise, sets are still stored strictly in order (R-SES-RECORD).
- **Unconsumed timers at completion count as skipped sets:**
  - Completing stores every unrecorded set with 0 reps. That covers a set whose timer is idle or still running. This is today's R-TRK-14 / R-SES-COMPLETE behaviour, now stated explicitly for a running timer.
  - The timer's Skip button is unchanged: it skips the rest and stores the reps shown.
- **"Skipped" in the session view:** in read-only Replay, a set with 0 reps reads `"Set k · Skipped"` instead of `"Set k · 0 reps · <w> kg"`. Edit mode still shows the reps field (0), so a skipped set can be corrected. Graphs already leave 0-rep sets out (R-SES-HISTORY).
- **Bigger weight on the tracking screen:** the weight label next to the slider uses a larger figure style than the reps label.
- **Feedback locks when the exercise is done:**
  - Once every timer of an exercise is consumed (done, skipped, or ringing, so all its sets are recorded), its feedback field is view-only and has no clear button.
  - Text being typed at that moment is recorded.
  - Later corrections go through Replay (R-SESS-4).
- **Hold the running timer's badge to reset it:**
  - Holding the hourglass badge of a running timer ("Resting") for one second resets the timer to idle.
  - Its set stays unrecorded and editable, with the values it shows, and nothing is written.
  - The timer can then be started or skipped again under the usual rules.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `session-tracking`:
  - Rest timer controls: per-exercise order, plus reset by hold.
  - Feedback field: view-only once the exercise is done.
  - Completion: a running timer's set gets 0 reps.
  - Weight label size.
- `service-layer`: sets are inserted in order within their exercise only.
- `progress-and-navigation`: the Replay view shows a 0-rep set as "Skipped".

## Impact

- **Spec:** `guidelines/SPEC-LLM-v2.md` changes:
  - R-SES-RECORD, R-TRK-8, R-TRK-10, R-TRK-12 (wording), R-TRK-13, R-TRK-14, R-TRK-15 (the stepping-ahead note).
  - R-CMP-TIMER (R-TRK-9), R-CMP-SLIDER (label size), R-SESS-2.
  - No database change, so `guidelines/db_schema` is untouched.
- **Code:**
  - `src/utils/tracking-timers.ts` (`canActOn`) and `src/services/tracking.ts` (`recordSet`).
  - `src/hooks/use-tracking-session.ts`: reset handler, and committing feedback on lock.
  - `src/components/rest-timer.tsx`: badge long-press.
  - `src/components/tracking-exercise.tsx`: read-only feedback.
  - `src/components/tracking-set-row.tsx` and `src/constants/theme.ts`: weight figure style.
  - `src/components/replay-view.tsx`: "Skipped" line.
- **Tests:**
  - U-09 (timer order) and the SS-23 / tracking-lifecycle "earlier exercise first" cases flip.
  - The UI-TT timer-locking tests that assume cross-exercise order change.
  - New catalogue entries cover reset, feedback lock, the Skipped line, the running-timer completion and the weight style.
- **Not affected:** the previous change `edit-in-progress-session`, which is not archived. It edits other requirements of the same specs (Session detail, Editing in Replay), so the deltas don't overlap.
