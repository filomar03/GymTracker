# Proposal

## Why

Stopping a ringing rest timer feels slow: after the tap, the red hourglass
finishes the half turn it is in (up to 1.1 s) before the done check shows and
the card moves on. Separately, the running hourglass drifts out of step with
the countdown it decorates. It looks in step at the start of a rest, and a
few seconds later it turns between the label's seconds.

**Why the drift happens** (found in `src/components/rest-timer.tsx`):

1. **Wrong period.** `SpinningHourglass` loops half turns of
   `HALF_TURN_MS = 1100` ms. The m:ss label changes every 1000 ms. Each turn
   therefore ends 100 ms later relative to the label than the one before.
   After about 5 s a turn lands halfway between two label changes. After
   11 s it lines up again, but one second behind. The cycle then repeats for
   the whole rest.
2. **Its own clock.** The loop is a Reanimated `withRepeat` on the animation
   clock. It starts when the badge mounts, not at the timer's start, and it
   restarts from 0 on every remount (leaving and resuming the screen). The
   animation clock also stops while the device sleeps. The bar was moved off
   that clock for the same reason (fix-timer-bar-sleep-drift), but the
   hourglass never was. Even with a 1000 ms period, its phase would not be
   tied to the timer's end.
3. **A late label.** The label is re-rendered by the screen's 250 ms tick
   (`TICK_MS`), so it changes up to 250 ms after the second really turns.
   An hourglass locked to the true second would still look up to a quarter
   second early.

## What Changes

- Stopping a ringing timer shows the done check at once and slides the card
  on at once, as a skip does. The hourglass no longer finishes its half turn.
  This applies to every way the ringing ends: tap, volume-down, the app
  leaving the foreground, leaving the screen.
- The running hourglass makes one half turn per second of the countdown. Each
  turn ends exactly when the label's second changes, and its angle is
  computed on every frame from the timer's wall-clock end, like the bar. It
  stays in step after a sleep, a trip to the background, or a reopened
  screen.
- While ringing, the hourglass keeps turning at the same cadence, phased from
  the moment the timer reached zero.
- The screen's tick wakes on the next second boundary of the running timer
  instead of on a fixed 250 ms grid, so the label changes in the same frame
  as the turn ends. The tick still checks at least every 250 ms.
- Removed: the wind-down state of `RestTimer` and its `onSettled` callback,
  the screen's deferred slides, and `SETTLE_TIMEOUT_MS`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `session-tracking`:
  - "A ringing timer shows a red spinning hourglass" is replaced by "A
    ringing timer's hourglass stops at once", which drops the wind-down: the
    done check shows as soon as the alarm stops.
  - "Block advances when a set's timer is over" now slides as soon as the
    alarm stops.
  - A new requirement keeps the running hourglass in step with the label.

## Impact

- **Code:**
  - `src/components/rest-timer.tsx`: the hourglass is driven by a frame
    callback; the wind-down and `onSettled` are removed.
  - `src/components/tracking-exercise.tsx` and
    `src/app/workouts/tracking/[planId].tsx`: the `onTimerSettled` wiring is
    removed.
  - `src/hooks/use-tracking-session.ts`: deferred slides and
    `SETTLE_TIMEOUT_MS` are removed, and the tick is aligned to the second.
  - `src/utils/tracking-timers.ts`: a pure turn-angle helper.
- **Rules:** R-TRK-11, R-TRK-15 and R-CMP-TIMER in
  `guidelines/SPEC-LLM-v2.md`.
- **Tests:**
  - Rewritten: C-T10, UI-TT28 and the wind-down parts of C-T14, UI-TT14 and
    UI-TT19 (`rest-timer-badge`, `tracking-timers` and `tracking-scroll`
    tests).
  - New: unit tests for the turn angle, and a test that the tick is aligned
    to the second.
  - Test catalogue: DV-10 updated and a new DV entry for the device check.
- **No** database, dependency or native changes.
