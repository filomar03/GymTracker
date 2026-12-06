# Proposal

## Why

At the end of a rest the user is often already back at the bar. Today the only ways out of a running timer are to wait for the alarm, or to hold the badge to reset it (which leaves the set unrecorded). There's no way to say "I'm ready" during the last seconds. The countdown also gives no visual warning that the rest is about to end, and a ringing timer swaps the hourglass for a different, alarming red stop button.

## What Changes

- **Final countdown window:** the last **10 seconds** of a running timer, or all of it when the rest is 10 s or shorter.
- **Ending early:**
  - Within the window, a **tap** on the running hourglass badge ends the rest at once.
  - The set is recorded with the reps and weight it shows, the timer becomes done **without ringing**, and the card moves on, exactly as when the timer ends while the screen is away (R-TRK-10, R-TRK-15, R-TRK-16).
  - Before the window, a tap still does nothing.
  - Holding the badge still resets the timer (R-TRK-9).
- **Colour fade:** during the window, the timer's bar fill and the hourglass badge fade smoothly from Accent to Alert red, reaching full red at zero.
- **Ringing timer:**
  - It keeps the **spinning hourglass** on a **red** badge, replacing the red stop-icon button.
  - Its label stays "Stop alarm", and a tap stops the alarm as Stop does today. The vibration ends at once, and the timer is done.
  - The hourglass finishes the half-turn it's in, then the badge turns into the green Done check.
  - Volume-down, leaving the app or leaving the screen stop it as before (R-TRK-11), with the same wind-down.
- **Accessibility:**
  - Within the window, the running badge's hint becomes "Tap to end the rest, hold to reset".
  - An accessibility action "End rest" is offered there, next to "Reset rest timer".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `session-tracking`: new requirements for the final countdown window (ending early, colour fade) and for the ringing hourglass badge.

## Impact

- Code:
  - `src/components/rest-timer.tsx`: window detection, an animated colour fade, the ringing hourglass badge, and the half-turn wind-down.
  - `src/hooks/use-tracking-session.ts`: a new `handleTimerEndEarly`.
  - `src/utils/tracking-timers.ts`: a `FINAL_WINDOW_MS` constant and an `inFinalWindow` helper.
  - `src/components/tracking-exercise.tsx` and `src/app/workouts/tracking/[planId].tsx`: wiring.
- Tests: C-T03, C-T06 and C-T07 change; new C-T, U and UI-TT entries in `guidelines/test catalog`, with their tests.
- Docs: R-TRK-7, R-TRK-8, R-TRK-9 / R-CMP-TIMER and R-TRK-11 in `guidelines/SPEC-LLM-v2.md`. No database change.
