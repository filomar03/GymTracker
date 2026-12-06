# Tasks

Catalogue ids below are the next free ones at the time of writing. Other pending changes take C-T08, U-38/39 and UI-TT22..26, so use the next free id in each section at apply time.

## 1. Final countdown window

- [x] 1.1 Add `FINAL_WINDOW_MS` and `inFinalWindow` to `src/utils/tracking-timers.ts` (design decision 1). Add a U entry (the window starts at 10 s left, a rest of 10 s or less is all window, and idle, ringing and done timers are never in it) and its test in `__tests__/utils/tracking-timers.test.ts`. Verify: the test passes and `src/utils` coverage stays at 100%.
- [x] 1.2 Add `handleTimerEndEarly` to `src/hooks/use-tracking-session.ts` (design decision 2). Wire `onTimerEndEarly` through `tracking-exercise.tsx` and `[planId].tsx`. Verify: `npx tsc --noEmit`.
- [x] 1.3 In `src/components/rest-timer.tsx`, give the running badge `onPress` (in the window only), the hint "Tap to end the rest, hold to reset", and an `activate` action "End rest" in the window (design decision 2). Update C-T07 (a tap before the window does nothing; the hold still resets) and add a C-T entry (in the window, a tap or the "End rest" action calls `onEndEarly`; before it, they don't). Verify: `npm test -- rest-timer-badge` passes.
- [x] 1.4 Add a UI-TT entry and its test in `__tests__/screens/tracking-timers.test.tsx`:
  - A tap with 8 s left records the shown values, shows Done with no vibration, slides to the next set, and lets the next timer start.
  - A tap with 40 s left changes nothing.
  - A 10 s rest can be ended at once.

  Verify: the test passes.

## 2. Colour fade

- [x] 2.1 Interpolate the fill colour and the running badge background between Accent and Alert over `[w, 1]` of `progress` (design decision 3). Verify: `npx tsc --noEmit`, and TH-01 passes (theme tokens only).
- [x] 2.2 Add a U entry for the window-start fraction `w` (60 s rest → 5/6, 10 s → 0, 5 s → 0), as a pure helper if it's extracted, or a C-T entry that checks the animated style's colour input range under the Reanimated mock. Verify: the test passes.

## 3. Ringing hourglass and wind-down

- [x] 3.1 Replace the ringing stop `IconButton` with a `Pressable` around a red hourglass badge labelled "Stop alarm", keeping one persistent `SpinningHourglass` across running and ringing (design decision 4). Update C-T03 and C-T06 (ringing shows a red hourglass badge labelled "Stop alarm" that calls `onStop`, with no stop icon). Verify: `npm test -- rest-timer` passes.
- [x] 3.2 Add the wind-down state and the `onSettled` prop to `RestTimer` (design decision 5). Add a C-T entry: after ringing → done, the red badge stays, can't be pressed, and is replaced by the done check once the wind-down completes, calling `onSettled` once. Verify: the test passes.
- [x] 3.3 Add the deferred slide to the hook (a `defer` set in `advanceTimers`, `handleTimerSettled`, and the timeout fallback) and wire `onTimerSettled` (design decision 6). Verify: `npx tsc --noEmit` and `npm run lint`.
- [x] 3.4 Update UI-TT14 and UI-TT19/21 where they assert a slide right after Stop: the slide now follows the settle. Add a UI-TT entry and its test:
  - Stop and volume-down end the vibration at once, keep the set recorded, and slide and focus only after the settle, or after the timeout without one.
  - Leaving the screen while ringing needs no slide.

  Verify: `npm test -- tracking` passes.
- [x] 3.5 Update R-TRK-7, R-TRK-8, R-TRK-9 / R-CMP-TIMER, R-TRK-11 and R-TRK-15 in `guidelines/SPEC-LLM-v2.md` (design decision 7). Verify: the text matches the delta.

## 4. Verify

- [x] 4.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`, and report any failure. Verify: all three pass.
- [ ] 4.2 On the emulator, check each of these:
  - The bar and badge fade to red over the last 10 s.
  - A tap at about 5 s left ends the rest with Done and no vibration.
  - A ringing timer shows the red spinning hourglass.
  - Tapping it stops the vibration at once, finishes the half-turn, shows Done, and only then slides.

  Add a device-checklist DV entry for the fade and the wind-down. Verify: the entry exists, with the observed result.
