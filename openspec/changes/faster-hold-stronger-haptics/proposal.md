# Proposal

## Why

On the phone the hold gestures of the tracking screen feel slow and their confirmation is hard to notice. Resetting a running timer, skipping with 0 reps and un-recording a finished set all need a full second, while Android's own long press is about half a second. The pulse that confirms them is Android's soft system long-press effect, which the user barely feels mid-workout.

## What Changes

- Every hold gesture on a rest timer takes **half a second** instead of one second:
  - holding a running timer's badge (reset),
  - holding Skip (skip with 0 reps),
  - holding the badge of an exercise's last finished set (un-record).
- The pulse that confirms them becomes a **firm vibration**: on Android a short full-strength buzz of the vibration motor (about 60 ms) instead of the soft system long-press effect, on iOS a heavy impact instead of a medium one. It still fires only for an allowed hold, as soon as the hold is recognised (today the same moment it takes effect), and a device without haptics still acts.
- Taps, accessibility actions, and every other press duration (plan cards, Resume card) are unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `session-tracking`: the three hold gestures take half a second, and the confirming pulse is a firm vibration.

## Impact

- `src/components/rest-timer.tsx`: `RESET_HOLD_MS` 1000 → 500 (one constant shared by the three holds).
- `src/utils/haptics.ts`: `holdPulse()` uses React Native's `Vibration` on Android and a heavy `impactAsync` on iOS. No new dependency (`VIBRATE` is already declared).
- Tests: C-T07 (the hold delay), U-39 (the pulse), and the device check DV-09 in `guidelines/test catalog`.
- Docs: R-TRK-8 and R-TRK-9 / R-CMP-TIMER in `guidelines/SPEC-LLM-v2.md`. No database change.
- Follow-up: `fix-press-after-hold` changes when a hold acts (on release) and builds on this change's text; apply this one first.
