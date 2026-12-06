# Tasks

Catalogue ids below are the next free ones at the time of writing. `rest-timer-final-countdown` and other pending changes take C-T08, U-38/39 and UI-TT22..26, so use the next free id in each section, and the next free KB number, at apply time.

## 1. Pin the bug

- [x] 1.1 Add `elapsedFraction(endsAt, totalMs, now)` (a `"worklet"`) to `src/utils/tracking-timers.ts`, with a U entry and its test in `__tests__/utils/tracking-timers.test.ts`: half way gives 0.5; past the end gives 1; before the start (clock moved back) gives 0; `totalMs` 0 gives 1. Verify with `npm test -- tracking-timers`, and check that `src/utils` coverage stays at 100% (`npm run test:coverage`).
- [x] 1.2 Add a C-T entry and a `test.failing` with KB-17 in `__tests__/components/rest-timer.test.tsx`: a running 90 s timer rendered with `endsAt = now + 45 000` (a mocked `Date.now`) shows a 50% fill, the same with `remainingMs` disagreeing with the animation's start. Add KB-17 to `guidelines/known bugs` (rules R-TRK-9 / R-CMP-TIMER; symptom, repro "lock the phone during a rest", where `rest-timer.tsx`), and the catalogue entry. Verify with `npm test -- rest-timer known-bugs`: the suite stays green.

## 2. Fix

- [x] 2.1 In `src/components/rest-timer.tsx`, add the `endsAt` prop, set `progress` from `elapsedFraction` on render, and drive it with `useFrameCallback` while running (design decisions 1-3). Remove the `withTiming` and `cancelAnimation` use on `progress`. Add `endsAt` to `TrackingExerciseSet.timer` in `src/components/tracking-exercise.tsx` and pass `timer.endsAt` from `src/app/workouts/tracking/[planId].tsx`. Turn the KB-17 test into a normal test and remove KB-17 from `guidelines/known bugs`. Verify with `npm test -- rest-timer tracking known-bugs` and `npx tsc --noEmit`.
- [x] 2.2 Update R-TRK-9 / R-CMP-TIMER in `guidelines/SPEC-LLM-v2.md`: the bar fill is the real elapsed time over the rest time at every moment, the time asleep or away included. If `rest-timer-final-countdown` is still pending, add a note to its design.md decision 3 that `progress` is now recomputed each frame rather than animated. Verify with `npm test -- meta` and `openspec validate fix-timer-bar-sleep-drift`.

## 3. Integration

- [x] 3.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`, and report any failure. On the emulator, check that a running bar moves smoothly, not in 1 s steps. With the user's OK, check on the phone: back up its database first (`~/Ai/projects/GymTracker-backups`), install with `-s`, start a 120 s rest, lock it for about 60 s and unlock. Verify that the bar is about half full and agrees with the label, and does not jump when the timer rings.
  - Done 2026-12-06: lint, typecheck and the suite pass. Emulator: the fill grows between screenshots 0.12 s apart (no 1 s steps), and after 20 s in the background the bar (0.194) agrees with the label (1:37 of 2:00). The phone check (lock for about 60 s) was not run: it needs the user's OK.
