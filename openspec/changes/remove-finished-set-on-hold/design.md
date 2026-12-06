# Design

## Context

- A set is stored (one `SessionSet` row, R-SES-RECORD) when its timer is skipped (`handleTimerSkip`) or expires (`finishExpired`). On the next load, a stored set gets a `done` timer (`timersFromState`). From then on the screen derives read-only state (`isCompleted`) and the feedback lock (`exerciseDone`) from the timer row, in `src/app/workouts/tracking/[planId].tsx`.
- `RestTimer` already has one hold: the running badge is a `Pressable` with `onLongPress` / `delayLongPress={RESET_HOLD_MS}` (1000 ms) and a `longpress` accessibility action, wired as `onTimerReset` → `handleTimerReset` (which only changes timers). Finished badges are plain images (C-T07).
- `recordSet` enforces strict in-order storage per exercise, from `sessionExerciseSets`. There is no delete of a single set today.
- No haptics library is installed. The alarm uses `Vibration` from react-native (R-TRK-11). The project is on Expo SDK 58, and `expo-haptics` (~58.0.x) exposes `impactAsync`, `notificationAsync`, `selectionAsync` and, on Android only, `performAndroidHapticsAsync(AndroidHaptics.*)`. The SDK 58 docs advise against the Vibrator-based `impactAsync` on Android.
- The hold on a running timer and the feedback lock came from `refine-set-tracking`, archived on 2026-12-06. This change's deltas build on that text, which is now in the main spec.

## Goals / Non-Goals

**Goals:**
- Undo the last finished set of an exercise in place, with a 1 s hold and no dialog. The set reopens with the values it was stored with.
- A haptic pulse on both holds (un-record, reset) when they take effect.
- The service stays the guardian: it refuses an un-record that would leave a gap or touch a completed session.

**Non-Goals:**
- Un-recording any set other than the exercise's last stored one (no cascade).
- Changing the set count of a session, or un-recording on completed sessions (Replay stays the correction path, R-SESS-4).
- Haptics anywhere else (start, skip, stop, arrows), or a setting to turn them off.
- Undo of Complete, or of a ringing timer (it has a Stop button, not a badge).

## Decisions

1. **Service: `unrecordSet(sessionId, position, setIdx)` in `src/services/tracking.ts`.** It runs in one `transaction`, reuses `sessionExerciseSets` and the same session, exercise and index checks as `recordSet`, then requires `stored.has(setIdx)` and no stored index above `setIdx`, and deletes the row by `(sess_ex_id, set_idx)`. Alternative: a generic `deleteSet` that cascades later sets. Rejected because the user chose "only the last finished".
2. **Eligibility is a pure helper in `src/utils/tracking-timers.ts`: `canUndoAt(timers, state, e, i)`.** It's true when set `i` is stored, its timer is `done` or `skipped`, and every later set of the exercise is unstored with an `idle` timer. That excludes a running or ringing next timer, so a running countdown can never land on a gap. The screen passes `onUndo` to the row only when it's true, the same way `onReset` is passed only while running. The service check backs it up.
3. **Hook: `handleTimerUndo(e, i)`.** It re-checks `canUndoAt`, then `write("Could not remove set", () => unrecordSet(...))`. Only on success does it set the timer to `{ status: "idle" }`, mark the set `stored: false` locally (the reps and weight on screen are the stored ones, so they stay), and pulse. A failed write alerts and reloads, like other writes. The write isn't optimistic, unlike skip: a failed un-record would otherwise flash an open set that is still in the DB. `shownSets` and `focusRequest` stay as they are (the card keeps the set, no scroll). `advanceTimers` isn't used, because the timer goes from over to idle and doesn't trigger a slide.
4. **Feedback relock needs no new state.** The `doneRef` effect already compares the `exerciseDone` of each exercise across timer changes. Un-recording turns it false, and consuming the timer again turns it true and commits the feedback again. `feedbackLocked={exerciseDone(row)}` unlocks the field by itself.
5. **RestTimer: an optional `onUndo` prop.** When the status is `done` or `skipped` and `onUndo` is set, the finished badge is wrapped in the same hold `Pressable` as the reset: `delayLongPress={RESET_HOLD_MS}`, label "Done" or "Skipped", hint `"Hold to remove the set"`, accessibility action `longpress` labelled `"Remove set"`. Without `onUndo` it stays a plain image, which is what earlier finished sets get. To avoid a duplicate, the reset wrapper is extracted into a small `HoldBadge` component inside `rest-timer.tsx`.
6. **Haptics: `src/utils/haptics.ts` exports `holdPulse()`.** On Android it calls `Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Long_Press)`, which is the system long-press feel and needs no VIBRATE use. Elsewhere it calls `Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)`. Fire and forget: the promise's rejection is swallowed, so a device without haptics still un-records or resets. The hook calls it, not the component, so a pulse means the action really took effect: no pulse on a refused or failed hold. Alternative: `notificationAsync(Success)` for the un-record. Rejected: one consistent "hold registered" feel is enough. Install with `npx expo install expo-haptics`. Jest maps `expo-haptics` to `test/mocks/haptics.ts` (spies), which lets the tests assert the pulse.
7. **Spec docs.** `guidelines/SPEC-LLM-v2.md` changes:
   - R-TRK-8: "a done or skipped timer never restarts, except that the last stored set of an exercise can be un-recorded".
   - R-TRK-9: the finished badge's hold, hint and action, and the haptic pulse on both holds.
   - R-TRK-10: an un-recorded set reopens editable with its stored values.
   - R-TRK-13: the feedback field unlocks.
   - R-SES-RECORD: deleting the last stored set of an exercise of the session in progress.

   `guidelines/db_schema` is unchanged.
8. **Shared requirement with `commit-feedback-on-edit-end`.** Both changes MODIFY "Feedback field behavior" in `session-tracking`, and each delta copies the requirement as it is in the main spec today. Archiving replaces the whole requirement block with the delta's copy, so the change archived second would drop the first one's edit. That change must therefore carry both edits.
   - This change's own edit: the closing description sentence "When one of the exercise's sets is un-recorded, the field SHALL become editable again, with its clear button, until every timer is consumed again, at which point the text it holds SHALL be recorded again.", and the scenario "Un-recording unlocks the feedback".
   - The other change's edit: the sentence "An edit SHALL be recorded each time it ends: …" (after the clear-button sentence), and five scenarios: "Recorded when focus moves away", "Enter ends the edit", "Closing the keyboard ends the edit", "Every edit is recorded" and "Existing line breaks are kept".
   - The check runs twice. At the start of apply (task 1.1) it merges early. Just before archiving (task 7.3) it runs again, because the other change may have been archived in between. If the other change is already archived: copy the requirement again from `openspec/specs/session-tracking/spec.md` and re-apply only this change's edit. `commit-feedback-on-edit-end` has the mirror rule (its design decision 5), so the order doesn't matter for the spec.
   - "Holding a running timer resets it" was also modified by `rest-timer-final-countdown` (archived 2026-12-06: a short press does nothing only before the final countdown). At apply time this delta's copy was rebuilt from the main spec, keeping that wording, with this change's edit (the haptic pulse, the finished-timer pointer) on top.

## Risks / Trade-offs

- [Archive order] `commit-feedback-on-edit-end` also modifies "Feedback field behavior". → Whichever is archived second re-applies its own edit on top of the main spec (decision 8, tasks 1.1 and 7.3).
- [Accidental undo] No dialog, so a stray 1 s hold on the badge drops a set. → Only the last finished set reacts, the haptic pulse makes it noticeable, and the set keeps its values, so tapping Skip again restores it exactly.
- [Values after leaving] An un-recorded set that the user leaves without restarting shows its seed on return (R-TRK-10: unstored sets show their seed). The stored reps and weight are kept only while the screen stays open. → Accepted and stated in the spec scenario.
- [Native module] `expo-haptics` is native code, so the dev build on the emulator and the phone has to be rebuilt. Expo Go isn't used.
- [Interleaving] Un-recording a set of exercise A while exercise B's timer runs is allowed: it changes only A's rows, and B's later recording doesn't depend on A. The reopened set of A can't start until B's timer ends (R-TRK-8).
