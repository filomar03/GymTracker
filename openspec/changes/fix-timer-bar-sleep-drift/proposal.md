# Proposal

## Why

The user sees the rest timer bar lag behind the countdown. They lock the phone, or go to the home screen, while a timer runs; on return the bar sometimes sits around half full though only a few seconds are left, and then it jumps to full when the timer rings. The label, the alarm and the recorded set are right; only the bar is wrong.

Cause (observed in the code): the bar is a one-shot Reanimated `withTiming` started when the timer starts (`src/components/rest-timer.tsx`). Reanimated times it with a clock that stops during deep sleep: `SystemClock.uptimeMillis()` and the frame time on Android, `CACurrentMediaTime()` on iOS. The timer itself (`endsAt`, the `m:ss` label, expiry) uses `Date.now()`, which keeps going. After a sleep the animation resumes where it paused, behind by the time slept. Android does not deep-sleep at once when the screen goes off, which is why it happens only sometimes.

## What Changes

- While a timer runs, its bar fill SHALL always equal the time elapsed over the rest time, computed from the timer's wall-clock end. This holds also after the device slept, the app was in the background or the screen was left. The bar and the `m:ss` label then always agree, and the bar no longer jumps when the timer rings.
- The bar is recomputed every frame from the end time instead of animated once. No other timer behaviour changes: states, controls, gating, ringing, recording.
- The in-flight change `rest-timer-final-countdown` fades the bar to red from the same progress value, so it inherits the fix: the fade can no longer start late after a lock.
- Records this bug as KB-17 in `guidelines/known bugs` while the fix is pending, and removes the entry once fixed.
- SPEC-LLM-v2.md R-TRK-9 / R-CMP-TIMER: the bar's fill is stated as elapsed / rest time at every moment, the time away included.

## Capabilities

### New Capabilities

### Modified Capabilities
- `session-tracking`: a running timer's bar shows the true elapsed fraction at all times, including on return from sleep or the background.

## Impact

- `src/components/rest-timer.tsx`: the fill is derived from a new `endsAt` prop on every frame, not from `withTiming`.
- `src/utils/tracking-timers.ts`: a pure worklet helper for the elapsed fraction.
- `src/components/tracking-exercise.tsx` (the `timer` prop type) and `src/app/workouts/tracking/[planId].tsx`: they pass `endsAt`.
- Tests: `__tests__/components/rest-timer.test.tsx`, `__tests__/utils/tracking-timers.test.ts`, the catalogue, and `guidelines/known bugs`.
- `guidelines/SPEC-LLM-v2.md`.
- Ordering with `rest-timer-final-countdown`: both edit `rest-timer.tsx`; see design.md.
