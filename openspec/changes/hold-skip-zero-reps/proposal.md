# Proposal

## Why

To mark a set as not performed during a workout, the user today has to tap "−" down to 0 reps (often 8 to 12 taps) and then tap Skip. A set with 0 reps is already the app's "Skipped" set: Replay shows it as "Skipped" (R-SESS-2) and graphs leave it out (R-SES-HISTORY). A single gesture should do it.

## What Changes

- **Hold to skip with 0 reps:** holding the Skip button of an idle rest timer for one second sets that set's shown reps to 0 and then skips it. The set is stored with 0 reps and the weight it shows (its seed, if untouched), completed and read-only, and the card moves on as for any skip (R-TRK-15, R-TRK-16).
- **Tap unchanged:** a tap on Skip still skips with the reps shown. Start is unchanged.
- **Same gating:** the hold has the same gating as a tap (R-TRK-8). A disabled Skip ignores both.
- **Accessibility:** the Skip button gets the hint `"Hold to skip the set with 0 reps"` and the accessibility action `"Skip set with 0 reps"`.
- **Haptic pulse:** a short pulse confirms the hold, the same `holdPulse` as `remove-finished-set-on-hold`.
- **Nothing written beforehand:** the 0 reps are only kept on screen until the skip stores the set. A failed write alerts and reloads, as skip does today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `session-tracking`: holding Skip skips the set with 0 reps.

## Impact

- **Code:**
  - `src/components/icon-button.tsx`: optional `onLongPress`, `delayLongPress`, `accessibilityHint` and `accessibilityActions` pass-through.
  - `src/components/rest-timer.tsx`: an optional `onSkipZero` prop on the idle Skip button.
  - `src/components/tracking-exercise.tsx`: wiring.
  - `src/hooks/use-tracking-session.ts`: a new `handleTimerSkipZero`.
  - `src/app/workouts/tracking/[planId].tsx`: wiring.
- **Dependency:** `expo-haptics` and `src/utils/haptics.ts`. They're added by `remove-finished-set-on-hold`; if this change is applied first, it adds them instead (see design).
- **Tests and docs:**
  - Component and screen tests, with their entries in `guidelines/test catalog`.
  - `guidelines/SPEC-LLM-v2.md` (R-TRK-8, R-TRK-9 / R-CMP-TIMER).
  - No database change.
