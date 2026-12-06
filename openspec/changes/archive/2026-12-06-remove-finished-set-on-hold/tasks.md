# Tasks

## 1. Prerequisites

- [x] 1.1 Check whether `commit-feedback-on-edit-end` is archived (`openspec list --json`; design decision 8). If it is, copy "Feedback field behavior" again from `openspec/specs/session-tracking/spec.md` into this delta, and re-apply only this change's edit: the un-record sentence and "Un-recording unlocks the feedback". If it isn't, change nothing; task 7.3 checks again before archiving. Verify: `openspec validate remove-finished-set-on-hold --strict` passes. If the other change is archived, also check that the delta's block contains "Enter ends the edit".
- [x] 1.2 Back up the phone DB to `~/Ai/projects/GymTracker-backups` with a sha256, before installing a build on it. Verify: the backup file and its checksum exist.
  - 2026-12-06: the phone was not attached (`adb devices` lists only the emulator), so no build was installed on it and there was nothing to back up. Back it up before the first install of this build on the phone.

## 2. Service: un-record the last stored set

- [x] 2.1 Add `unrecordSet(sessionId, position, setIdx)` to `src/services/tracking.ts` (design decision 1): one transaction, the same session, exercise and index checks as `recordSet`, it refuses an unstored set and a set with a later stored set, and it deletes the row by `sess_ex_id` + `set_idx`. Document it in the module header. Verify: `npx tsc --noEmit`.
- [x] 2.2 Add catalogue entries SS-29 (deletes the last stored set and it can be stored again with new values; other exercises and feedback unchanged) and SS-30 (refuses an earlier set, an unstored set, a completed or missing session, an unknown exercise or index, writing nothing) to `guidelines/test catalog` §3.8, and their tests in `__tests__/services/tracking-lifecycle.test.ts`. Verify: `npm test -- tracking-lifecycle` passes and `npm run test:coverage` keeps `src/services` at its thresholds.
- [x] 2.3 Update R-SES-RECORD in `guidelines/SPEC-LLM-v2.md`: the last stored set of an exercise of the session in progress can be deleted (un-recorded), never an earlier one, never on a completed session. Verify: the text matches the `service-layer` delta.

## 3. Eligibility helper

- [x] 3.1 Add `canUndoAt(timers, state, e, i)` to `src/utils/tracking-timers.ts` (design decision 2). Verify: `npx tsc --noEmit`.
- [x] 3.2 Add catalogue entry U-38 (true only for a stored set with a done or skipped timer whose later sets are all unstored and idle; false for ringing, running, idle, an earlier finished set, a next set running or ringing, and out-of-range indexes) and its test in `__tests__/utils/tracking-timers.test.ts`. Verify: `npm test -- tracking-timers` passes and coverage keeps `src/utils` at 100%.

## 4. Haptics

- [x] 4.1 (covered by `hold-skip-zero-reps`) Run `npx expo install expo-haptics` (Expo SDK 58). Verify: `package.json` lists `expo-haptics` ~58.0.x and `npx expo-doctor` reports no new issue.
- [x] 4.2 (covered by `hold-skip-zero-reps`) Add `src/utils/haptics.ts` with `holdPulse()` (design decision 6): Android `performAndroidHapticsAsync(AndroidHaptics.Long_Press)`, otherwise `impactAsync(ImpactFeedbackStyle.Medium)`, and a rejected promise swallowed. Add `test/mocks/haptics.ts` (jest spies) and map `^expo-haptics$` to it in `jest.config.js`. Verify: `npx tsc --noEmit`.
- [x] 4.3 (covered by `hold-skip-zero-reps`) Add catalogue entry U-39 (Android calls the Long_Press haptic, iOS calls a medium impact, a rejection is swallowed) and its test in `__tests__/utils/haptics.test.ts`. Verify: the test passes and coverage keeps `src/utils` at 100%.

## 5. Rest timer: hold on the finished badge

- [x] 5.1 In `src/components/rest-timer.tsx`, extract the running-badge hold `Pressable` into a `HoldBadge` and add an optional `onUndo` prop. A done or skipped badge with `onUndo` becomes a hold button: label "Done" or "Skipped", hint `"Hold to remove the set"`, `longpress` action `"Remove set"`, `delayLongPress={RESET_HOLD_MS}`. Without `onUndo` it stays a plain image. Verify: `npx tsc --noEmit`.
- [x] 5.2 Update C-T07's text in the catalogue ("finished badges are not buttons" becomes "finished badges without `onUndo` are not buttons") and its test, and add C-T08 (with `onUndo`, a 1000 ms hold or the `longpress` action calls it, a tap does not; hint and action label as above) in `__tests__/components/rest-timer-badge.test.tsx`. Verify: `npm test -- rest-timer-badge` passes.
- [x] 5.3 Pass `onTimerUndo` through `src/components/tracking-exercise.tsx` (and `tracking-set-row.tsx` if it relays the timer props) the way `onTimerReset` is passed. Verify: `npx tsc --noEmit`.

## 6. Tracking screen: un-record and pulse

- [x] 6.1 Add `handleTimerUndo(e, i)` to `src/hooks/use-tracking-session.ts` (design decision 3): re-check `canUndoAt`, call `write("Could not remove set", …)` with `unrecordSet`, and on success set the timer to idle, mark the set `stored: false` (values kept) and call `holdPulse()`. No slide, no focus request. Return it from the hook.
- [x] 6.2 Call `holdPulse()` in `handleTimerReset` once the timer is reset (not when the status check bails out).
- [x] 6.3 In `src/app/workouts/tracking/[planId].tsx`, pass `onTimerUndo={(i) => handleTimerUndo(e, i)}` and let the row offer the hold only where `canUndoAt` is true. Verify: `npx tsc --noEmit`.
- [x] 6.4 Add catalogue entries and tests in `__tests__/screens/tracking-timers.test.tsx`:
  - UI-TT22: holding the last finished set's badge (skipped, and done after Stop) deletes its row, shows Skip and Rest with the full time and the stored reps and weight, editable, keeps the card on that set without scrolling, and pulses once.
  - UI-TT23: an earlier finished set, a finished set whose next timer is running, a ringing timer and a tap do nothing, with no pulse.
  - UI-TT24: a failed `unrecordSet` alerts "Could not remove set", reloads, and doesn't pulse.
  - UI-TT25: un-recording, leaving and returning shows the set open with its seed.

  Extend UI-TT17 with "and pulses once", and assert it. Verify: `npm test -- tracking-timers` passes.
- [x] 6.5 Add catalogue entry UI-T14 (or the next free UI-T id, if `commit-feedback-on-edit-end` took UI-T14; it plans to use the same id) and its test (in the tracking values screen test): a fully recorded exercise's feedback unlocks after un-recording its last set, accepts typing and clearing, and records the typed text again when that set's timer is consumed again. Verify: the test passes.
- [x] 6.6 Update `guidelines/SPEC-LLM-v2.md`:
  - R-TRK-8: the exception to "never restarts".
  - R-TRK-9 / R-CMP-TIMER: the finished badge's hold, hint and action; the haptic pulse on both holds.
  - R-TRK-10: an un-recorded set reopens editable with its stored values; leaving drops them to the seed.
  - R-TRK-13: the feedback unlocks and records again.

  Verify: the text matches the `session-tracking` delta.

## 7. Verify

- [x] 7.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`, and report any failure. Verify: all three pass.
- [x] 7.2 Rebuild the dev build (expo-haptics is native), and install it on the emulator and on the phone with `-s` (never `installDebug`). On the device: skip a set, hold its badge and feel the pulse, check that the set reopens with its values; check that a reset of a running timer pulses; check that an earlier finished badge doesn't react. Add a DV-09 device-checklist entry for the pulse. Verify: the checklist entry exists, with the observed result.
  - Done 2026-12-06 on the emulator (DV-09). The phone was not attached, so the build wasn't installed on it and the phone check is still to do (back up its database first, task 1.2).
- [x] 7.3 Before archiving, check again whether `commit-feedback-on-edit-end` is archived (design decision 8). It may have been archived since task 1.1. If it is, and this delta doesn't already contain its edit, copy "Feedback field behavior" again from `openspec/specs/session-tracking/spec.md` and re-apply only this change's edit (the un-record sentence and "Un-recording unlocks the feedback"). Leave this unticked until it has been run right before `/opsx:archive`. Verify: `openspec validate remove-finished-set-on-hold --strict` passes. If the other change is archived, the delta's block also contains its edit-end sentence and its five scenarios. If it isn't, the block matches the main spec plus this change's edit only.
