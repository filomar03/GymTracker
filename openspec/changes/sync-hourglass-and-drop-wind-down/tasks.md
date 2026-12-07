# Tasks

## 1. Pure timing helpers

- [ ] 1.1 Add the worklet `hourglassAngle(endsAt, now)` to `src/utils/tracking-timers.ts`. It sets the angle from the time since the last label change, with a half turn over the last `TURN_MS` (700) of each second, `HEAVY_EASE` and the parity offset (design §1), and it stays valid past `endsAt`. Move `HEAVY_EASE` there from `rest-timer.tsx`. Verify with new unit tests U-46 in `__tests__/utils/tracking-timers.test.ts`:
  - the hourglass is upright for the first 300 ms after a boundary;
  - it is at 180° exactly on a boundary, at `endsAt − n·1000`;
  - it is at 0°/180° at the same instants after `endsAt`;
  - it never moves backwards across a second;
  - it gives the same angle for the same `endsAt − now`, wherever the timer started.
- [ ] 1.2 Add `nextTickDelay(endsAts, now)`, equal to `min(TICK_MS, msToNextSecond + 1)` over the running ends and `TICK_MS` when none is running. Verify with U-47:
  - 250 ms from a boundary gives 250 ms;
  - 40 ms before a boundary gives 41 ms;
  - with two ends it takes the soonest;
  - with no ends it gives 250 ms.
- [ ] 1.3 Add the U-46 and U-47 entries to `guidelines/test catalog`. Verify with the catalogue meta-tests (H-14): `npx jest __tests__/meta`.

## 2. Hourglass on the wall clock

- [ ] 2.1 In `RestTimer`, add a `turn` shared value set by the existing `onFrame` from `hourglassAngle(end, Date.now())`, and keep the frame callback active while the timer is running **or** ringing. Leave `end` unchanged on running → ringing; a timer mounted already ringing takes `Date.now()` (design §2). Replace the `withRepeat` loop in `SpinningHourglass` with a view rotated by `turn`, and remove `HALF_TURN_MS`. Verify by extending C-T13 or adding C-T15 in `__tests__/components/rest-timer-badge.test.tsx`: the frame callback is active for running and ringing and inactive for idle, done and skipped, and no `withRepeat` is started.
- [ ] 2.2 Update R-CMP-TIMER in `guidelines/SPEC-LLM-v2.md`: the running hourglass makes one half turn per second, ending as the label changes, on the wall clock, and ringing keeps the cadence. Add the C-T15 catalogue entry (or amend C-T13's). Verify that `grep -n '180°' guidelines/SPEC-LLM-v2.md` shows the new wording and H-14 passes.

## 3. No wind-down

- [ ] 3.1 In `RestTimer`, remove `shownStatus`, `windingDown`, `settle`, the `onSettled` prop and the "Done" wind-down variant of the hourglass badge, so ringing → done renders the done check at once. Keep the hold detector mounted from running to ringing. Verify by rewriting C-T10, which now expects the check in the same render as `status: "done"`, after `ringing`, with no animation end needed, and by trimming C-T14 to running → ringing. Both pass.
- [ ] 3.2 In `useTracking` (`src/hooks/use-tracking-session.ts`), remove `pendingSlidesRef`, `handleTimerSettled`, `SETTLE_TIMEOUT_MS` and the `defer` parameter of `advanceTimers`, so a stopped alarm slides like a skip. Remove `onTimerSettled` from `TrackingExercise` and from `src/app/workouts/tracking/[planId].tsx`. Verify:
  - `grep -rn 'SETTLE_TIMEOUT_MS\|onSettled\|onTimerSettled\|windingDown' src __tests__` returns nothing;
  - `npx tsc --noEmit` passes.
- [ ] 3.3 Rewrite UI-TT28 in `__tests__/screens/tracking-timers.test.ts(x)` and `__tests__/screens/tracking-scroll.test.tsx`:
  - Stop and volume-down cancel the vibration and slide the card to the next set in the same act, with no animation end and no timeout;
  - the next exercise scrolls into view at once;
  - leaving the screen while ringing still reopens on the first open set.

  Update the UI-TT14 and UI-TT19 descriptions so they no longer mention the wind-down. Verify that both files pass.
- [ ] 3.4 Update R-TRK-11, R-TRK-15 and R-CMP-TIMER ("Once stopped the hourglass finishes…") in `guidelines/SPEC-LLM-v2.md` to the immediate done check and slide. Update the catalogue entries C-T10, C-T14, UI-TT14, UI-TT19 and UI-TT28, and DV-10's wind-down sentence (marked as superseded by this change). Verify that `grep -n 'half turn\|wind' guidelines/SPEC-LLM-v2.md "guidelines/test catalog"` shows only intentional history, and that H-11 and H-14 pass.

## 4. Tick on the second

- [ ] 4.1 In `useTracking`, replace the `setInterval(…, TICK_MS)` with a self-rescheduling `setTimeout` using `nextTickDelay`. It keeps one handle, which the cleanup clears, and leaves `finishExpired` and the background branch unchanged. Verify with a new UI-TT29 test (fake timers, a 90 s timer started 300 ms past a wall-clock second): the label reads 1:29 within 2 ms after each `endsAt − n·1000` and not before. After the timer rings and is stopped, and the screen is left, `jest.getTimerCount()` shows no leftover tick. Existing tick-dependent tests (UI-TT*) still pass.
- [ ] 4.2 Add the UI-TT29 catalogue entry and note the aligned tick in R-TRK-11 or the tracking-timer rule where `TICK_MS` is described. Verify that H-11 and H-14 pass.

## 5. Integration and device check

- [ ] 5.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`. Verify there are 0 errors and every suite passes. Report the result, ignoring failures caused by the user's own uncommitted edits.
- [ ] 5.2 Add DV-19 to the catalogue and run it on the emulator (`gymtest`, debug or release build; back up its database first):
  - Start a 90 s rest and record the screen (`adb -s emulator-5554 shell screenrecord`).
  - Stepping the video frame by frame, each half turn ends within about 3 frames of the label change, at the start, after 60 s, and after a 45 s wall-clock jump (`date` as root, as in the fix-timer-bar-sleep-drift check).
  - Let it ring, then tap the badge: the done check is in the next frame and the card slides at once.

  Record the result in DV-19. Verify that the entry holds the observed numbers. Leave the phone check pending in the `pending-phone-checks` memory note, and add an item for retuning `TURN_MS` if the user finds 700 ms too quick or too slow.
