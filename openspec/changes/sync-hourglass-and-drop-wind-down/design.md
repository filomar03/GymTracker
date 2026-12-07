# Design

## Context

For the problem and its three causes, see proposal.md, "Why". The relevant
current pieces are:

- `RestTimer` (`src/components/rest-timer.tsx`) already fills the bar from
  the wall clock. A `useFrameCallback` worklet sets
  `progress = elapsedFraction(end, total, Date.now())` on every frame while
  the timer runs. `end` is a shared value set from the `endsAt` prop.
- `SpinningHourglass` is a separate `withRepeat` loop of two 1100 ms
  `withTiming` half turns with `HEAVY_EASE`. On `spinning=false` it finishes
  its turn, then calls `onStopped`. `RestTimer` keeps a `windingDown` state
  between ringing → done and the end of that turn, and then calls
  `onSettled`.
- `useTracking` (`src/hooks/use-tracking-session.ts`) defers a stopped
  alarm's slide. `advanceTimers(next, defer)` parks it in `pendingSlidesRef`
  until `handleTimerSettled` runs, or until `SETTLE_TIMEOUT_MS` (1300 ms)
  passes.
- The label is `Math.ceil(remaining / 1000)`, where
  `remaining = endsAt − now` and `now` is set by a `setInterval` of
  `TICK_MS = 250`. Only one timer runs at a time (spec: "Only one timer at a
  time").

## Goals / Non-Goals

**Goals:**
- The hourglass phase is a pure function of `endsAt` and `Date.now()`,
  computed on the UI thread like the bar.
- The label's second changes within about 50 ms of the true boundary.
- A stopped alarm is a plain status change with no animation in between.

**Non-Goals:**
- Changing the hourglass's look, its colours, the final-countdown fade, or
  the bar.
- Moving the label onto the UI thread (animated text). Aligning the JS tick
  is enough for the 50 ms bound.
- Any change to the tick's background or expiry handling (`finishExpired`).

## Decisions

### 1. Hourglass angle from the wall clock, in the bar's frame callback

Add a worklet to `src/utils/tracking-timers.ts`:

```
hourglassAngle(endsAt, now) → degrees
```

- `sinceTick` is the time since the last label change:
  `1000 − ((endsAt − now) mod 1000)`, normalised to `0..999`. It also holds
  past `endsAt`, which keeps ringing in phase.
- The half turn occupies the last `TURN_MS` of each second. The angle is
  `180 × HEAVY_EASE(max(0, sinceTick − (1000 − TURN_MS)) / TURN_MS)`, plus
  180 when the parity of the current second is odd. The hourglass is
  symmetric, so this parity term only keeps the rotation going one way.
- With 0 to 1000 − `TURN_MS` ms since the label changed, the hourglass rests
  upright. It then turns, and lands as the next second shows.

`RestTimer` adds a `turn` shared value that the existing `onFrame` sets
alongside `progress`. The callback is active while the timer is **running
or ringing**. `SpinningHourglass` becomes a plain view that rotates by
`turn`.

- **Alternative:** keep `withRepeat` with a 1000 ms period. Rejected: it
  fixes cause 1 only. Its phase still comes from the mount time and still
  stops during sleep (causes 2 and 3 of the proposal).
- **Alternative:** turn at the start of each second instead of its end.
  Rejected for now: a turn that lands on the new number reads as a clock
  tick. `TURN_MS` and the phase are constants that the device check
  (task 5) can retune without a spec change, as long as the turn still ends
  on the label's change.
- **`TURN_MS = 700`:** the heavy ease is still for most of its first and
  last thirds, so the visible motion is around the middle. 700 ms keeps a
  clear upright pause between turns. The old loop never paused, but it
  turned once every 1.1 s, so the new cadence looks like the old one.

### 2. Ringing keeps the end of the run

On running → ringing the screen drops `endsAt` (`TimerState` "ringing" has
no end). In `RestTimer`'s status effect, `end` is now left unchanged when
the status goes from running to ringing. The ringing turns then continue at
the same phase from the instant of zero.

A timer mounted already ringing has no previous end, for example after the
card re-renders. It falls back to `Date.now()`; a phase jump there is
invisible because nothing preceded it.

- **Alternative:** add `endsAt` to the ringing `TimerState`. Rejected: it
  touches the timer state machine, `timerCache` and many tests for a
  cosmetic phase.

### 3. Tick aligned to the next second boundary

Replace the `setInterval(…, TICK_MS)` with a self-rescheduling `setTimeout`.
Its delay is

```
min(TICK_MS, msToNextSecond(endsAt, now) + 1)
```

taken over the running timers, where `msToNextSecond = (endsAt − now) mod
1000`. This wakes once just past each label boundary and at least every
250 ms, so `finishExpired` and the background check keep today's cadence.

The 1 ms margin makes sure `Math.ceil` has already crossed when the tick
renders. The pure delay helper sits next to `hourglassAngle` and gets its
own unit test.

- **Alternative:** a 16 ms tick. Rejected: up to 60 renders a second of the
  whole tracking screen for a label that changes once a second.

### 4. Drop the wind-down entirely

The following are removed:

- **In `RestTimer`:** `shownStatus`/`windingDown` and the `onSettled` prop.
  A ringing → done change renders the done check directly.
- **In `HoldBadge`'s "Done" variant:** the wind-down label.
- **In `TrackingExercise`:** the `onTimerSettled` prop.
- **In `useTracking`:** `pendingSlidesRef`, `handleTimerSettled`, the
  `defer` parameter of `advanceTimers` and `SETTLE_TIMEOUT_MS`.

Every stop path (tap, volume-down, AppState, leaving the screen) already
goes through `advanceTimers`. Without the deferral, `slide` treats ringing
→ done like skipped.

The hold detector still stays mounted from running to ringing (C-T14); only
its wind-down part goes.

## Risks / Trade-offs

- **[Risk]** A JS `setTimeout` on Android can fire a few ms to a few frames
  late under load, so the label can trail the turn by more than 50 ms on a
  busy frame.
  → The bound is checked on the emulator and the phone (DV entry). If it
  fails, the fallback is to drive the label from the UI thread. That is out
  of scope here and would be a follow-up change.
- **[Risk]** Re-scheduling the tick on every wake could leak a timer on
  unmount.
  → The effect owns one handle and clears it in its cleanup. A test runs
  the timer to the end and leaves the screen with no pending timers.
- **[Trade-off]** Losing the wind-down removes a deliberate "settling"
  touch. The user asked for this; the done check now appears in the frame
  after the tap.
- **[Risk]** The Reanimated Jest mock does not run frame callbacks.
  → The angle is unit-tested as a pure worklet function, as
  `elapsedFraction` is. The component test only checks that the frame
  callback is active while running or ringing, and inactive otherwise.

## Migration Plan

JS only: no data, schema or native change. Ship it in the next dev or
release build. Rollback is a revert of the change's commits.
