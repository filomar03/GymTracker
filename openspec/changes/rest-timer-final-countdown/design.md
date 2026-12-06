# Design

## Context

- **`RestTimer`** (`src/components/rest-timer.tsx`):
  - The bar fill is a Reanimated `progress` shared value (`withTiming(1, { duration: left, easing: linear })` while running), and `useAnimatedStyle` sets the width.
  - The running badge is a hold-only `Pressable` around `StatusBadge` (with `SpinningHourglass`: a `withRepeat` of two `HALF_TURN_MS` = 1100 ms half turns with a heavy ease).
  - Ringing shows a separate red `IconButton` "Stop alarm", and the fill is styled red.
  - The component receives `remainingMs` on each screen tick (`TICK_MS` 250).
- **Hook** (`use-tracking-session.ts`):
  - `finishExpired(silent)` turns expired timers ringing (live) or done (away) and records them.
  - `stopRinging` calls `advanceTimers(silenced(timers))`. `advanceTimers` immediately slides each card whose timer became done or skipped, and requests focus (R-TRK-15, R-TRK-16).
  - The alarm vibration runs while any timer is `ringing`.
- **Theme:** `Accent` `#3c87f7`, `Alert` `#e5484d`, `Success`.

## Goals / Non-Goals

**Goals:**
- Tap to end in the last 10 s, recorded as done, no ringing.
- A smooth Accent → Alert fade of the fill and badge over the window.
- A red spinning hourglass while ringing, a tap to stop, and a half-turn wind-down before the done check and before the card slides on.

**Non-Goals:**
- A configurable window length, sound, or a change to the vibration pattern.
- A change to the idle, skipped or done visuals, or to the reset hold, other than its hint text in the window.

## Decisions

1. **The window is a pure helper.** `FINAL_WINDOW_MS = 10_000` and `inFinalWindow(t, now)` (`t.status === "running" && t.endsAt - now <= FINAL_WINDOW_MS`) live in `src/utils/tracking-timers.ts`. A rest of 10 s or less is all window, because `endsAt - start ≤ 10 s`.
2. **End early.** `handleTimerEndEarly(e, i)` re-checks `inFinalWindow` against `Date.now()`, then calls `advanceTimers(withTimer(…, { status: "done" }))` and `write("Could not save set", () => { recordSet; markStored })`. That's the same as `handleTimerSkip`, but the status is `done`, so it renders as Done, not Skipped. There's no ringing, so it slides at once.
   - In `RestTimer`, the running `Pressable` gets `onPress={inWindow ? onEndEarly : undefined}`, where `inWindow = remainingMs <= FINAL_WINDOW_MS`, computed from the `remainingMs` prop on every tick.
   - The hint and the `accessibilityActions` (adding `{ name: "activate", label: "End rest" }`) switch with it.
   - The hook's re-check guards against a stale tick.
3. **Colour fade on the UI thread.** The window start, as a progress fraction, is `w = max(0, 1 - FINAL_WINDOW_MS / totalMs)`.
   - The fill colour is `interpolateColor(progress.value, [w, 1], [Accent, Alert])`. Below `w` it clamps to Accent, and at 1 it's full Alert.
   - The running badge background uses the same interpolation, in an animated style on its wrapper.
   - Because `progress` already animates linearly to 1 over the remaining time, the fade is smooth and matches the remaining seconds with no extra ticking.
   - When `totalMs` ≤ 10 s, `w` is 0, so the fade covers the whole rest.
4. **The ringing badge is the hourglass, in red.** When the status is `ringing`, `RestTimer` renders a `Pressable` (label "Stop alarm", role button) around a red `StatusBadge` that keeps the same `SpinningHourglass`, so the turning never visibly restarts between running and ringing. The hourglass is lifted into a component that persists across running → ringing → wind-down, so its shared value isn't recreated. `onPress={onStop}`. The separate stop `IconButton` is removed.
5. **Wind-down.** When the status leaves `ringing` (to done), `RestTimer` enters a local `windingDown` state. It:
   1. Cancels the repeat.
   2. Animates `turn` with `withTiming` to the next multiple of 180°. The duration is proportional to the angle left (at most `HALF_TURN_MS`), with a gentle ease-out.
   3. On completion, `runOnJS` clears `windingDown` and calls a new `onSettled` prop.

   While `windingDown` is set, it keeps showing the red hourglass badge, not interactive, and then it renders the done check.
6. **The slide waits for the wind-down.** `stopRinging` still flips the timers to done immediately: the vibration stops, `exerciseDone` and the feedback lock react, and the set was already recorded when it started ringing. Only for timers that were *ringing*, it defers the R-TRK-15 slide and the R-TRK-16 focus. `advanceTimers` gets a `defer` set of `[e, i]` keys that it skips, and the screen passes `onTimerSettled(e, i)`, which runs the deferred slide and focus.
   - A safety timeout of `HALF_TURN_MS + 200` ms runs the deferred slide when no settle arrives (for example, the card isn't mounted). The settle and the timeout run it at most once.
   - When the screen is left or the app is backgrounded, the stop needs no slide: on return, `load` opens on the first open set.
7. **Spec text in `guidelines/SPEC-LLM-v2.md`:**
   - R-TRK-8: running → done by tap in the final 10 s.
   - R-TRK-7: the state list gains running → done directly.
   - R-TRK-9 / R-CMP-TIMER: the window, the hint and action, the colour fade, the red hourglass ringing badge, and the wind-down. "Stop alarm" moves from an icon to the badge.
   - R-TRK-11: the wind-down.
   - R-TRK-15: the slide after a stop waits for the wind-down.

## Risks / Trade-offs

- [Accidental early end] A tap meant for something else, in the last 10 s, records the set slightly early. → The rest is almost over anyway, the set's values are the ones shown, and the user would have tapped Stop seconds later.
- [Deferred slide complexity] Deferring only the ringing → done slide adds a second path in `advanceTimers`. → It's limited to an explicit `defer` set, it has a timeout fallback, and UI-TT tests cover Stop, volume-down and the timeout.
- [Animation in Jest] The Reanimated mock runs `withTiming` callbacks synchronously or not at all. → Tests drive `onSettled` directly and cover the timeout path with fake timers. The real wind-down is checked on the emulator.
