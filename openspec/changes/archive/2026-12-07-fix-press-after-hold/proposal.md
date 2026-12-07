# Proposal

## Why

On the phone, right after a hold gesture on the tracking screen, the next press is lost. After skipping a set with 0 reps by holding Skip, the next set's Skip does nothing, whether tapped or held. After resetting a running timer by holding its badge, the next tap on Start is ignored too. Only the press after that works. The same thing happened on the emulator during earlier checks: after a hold-reset, a tap on Start was ignored and only the next press started the timer.

## What Changes

- A hold on a rest-timer control (reset a running timer, skip with 0 reps, un-record the last finished set) **takes effect when the finger lifts**, after the hold has been recognised, instead of while the finger is still down.
- The firm pulse still comes **as soon as the hold is recognised**, while the finger is down, so the user knows they can let go.
- The **next tap or hold after any hold works as usual**, on the same card or any other control.
- A press shorter than the hold is still a tap. Accessibility actions are unchanged: they act at once.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `session-tracking`: a new requirement fixes when a hold acts (on release) and that the press after a hold is never lost.

## Impact

- `src/components/rest-timer.tsx` (`HoldBadge`, the Skip hold) and `src/components/icon-button.tsx`: the hold arms on long press and runs on release; the pulse moves from the hook to the moment the hold is recognised.
- `src/hooks/use-tracking-session.ts`: `handleTimerReset`, `handleTimerSkipZero` and `handleTimerUndo` no longer pulse.
- Tests: C-T07, C-T08, C-T11, UI-TT17, UI-TT22-26 and a new C-T entry; a device-checklist entry.
- Docs: R-TRK-9 / R-CMP-TIMER in `guidelines/SPEC-LLM-v2.md`.
- Builds on `faster-hold-stronger-haptics` (half-second holds, pulse when the hold is recognised); apply that change first.
