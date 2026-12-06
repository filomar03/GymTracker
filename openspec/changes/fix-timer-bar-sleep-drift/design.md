# Design

## Context

See proposal.md for the symptom and the cause. Current code:

- The screen keeps each running timer as `{ status: "running", endsAt }` with `endsAt = Date.now() + rest` (`use-tracking-session.ts`). A 1 s `setInterval` sets `now` and expires timers; the screen passes `remainingMs = endsAt - now` to `RestTimer`, which shows `m:ss` from it.
- `RestTimer` keeps `progress` (a shared value). On a status change to `running` it sets `progress = 1 - remaining / total`, then `withTiming(1, { duration: remaining, easing: linear })`. Nothing re-syncs it later: the effect deps are `[status, totalMs]`.
- Reanimated's animation clock leaves out deep sleep on both platforms (Android `NativeProxy.getAnimationTimestamp` → `SystemClock.uptimeMillis()`, iOS `CACurrentMediaTime()`). So does the frame timestamp it passes to `onFrame`.
- In Jest the Reanimated mock makes `useFrameCallback` a no-op and `useAnimatedStyle` run once on render.
- The in-flight change `rest-timer-final-countdown` interpolates the fill and badge colour from `progress` over `[w, 1]`, and adds a wind-down.

## Goals / Non-Goals

**Goals:**
- The bar equals the wall-clock elapsed fraction on every frame, including the first frame after sleep, background or remount.
- `progress` keeps its meaning (0..1 elapsed), so `rest-timer-final-countdown`'s colour fade works unchanged on top.

**Non-Goals:**
- No change to how timers expire, ring or are stored. The label stays on the screen's 1 s tick.
- No handling of the user changing the device clock mid-rest. The timer already uses `Date.now()` for expiry, and the bar now follows the same clock, which is consistent.
- No background notification or alarm while the app is away. R-TRK-11 is unchanged.

## Decisions

1. **Fill from the end time, per frame.** `RestTimer` gets `endsAt?: number`: the wall-clock end of a running timer, from `Date.now()`, which the screen already has. A `useFrameCallback` runs while the status is `running` and sets `progress.value = elapsedFraction(endsAt, totalMs, Date.now())`. `Date.now()` inside a worklet reads the wall clock, unlike the frame timestamp. The first frame after a sleep or background therefore draws the right fill, and no timing state is carried across.
   - Alternative: restart `withTiming` from the real remaining time on `AppState` "active". It fixes the lock case but leaves any other pause of the frame clock wrong. It also depends on the order of the screen's `now` update and the restart. Rejected.
   - Alternative: drive the fill from the screen's 1 s tick (`withTiming` to the next tick's value). The drift is bounded by 1 s, but it is still a second animation clock, and it means more JS work. Rejected.
2. **The pure helper `elapsedFraction(endsAt, totalMs, now)`** in `src/utils/tracking-timers.ts`, marked `"worklet"`: `clamp(1 - (endsAt - now) / totalMs, 0, 1)`, and 1 when `totalMs <= 0`. It is unit-tested, which keeps `src/utils` at 100% coverage. The same helper sets the initial value on render on the JS side, so a remount shows the right fill before the first frame. That is also what the component tests can see under the mock.
3. **Frame callback lifecycle.** `useFrameCallback(cb, false)`, then `setActive(status === "running" && endsAt !== undefined)` in an effect on `[status, endsAt, totalMs]`. Other statuses set `progress` to 0 (idle) or 1 (ringing, done, skipped) as today. The `withTiming` and `cancelAnimation` calls on `progress` are removed. The callback is inactive except while running, and only one timer runs at a time (R-TRK-8). That makes it one tiny worklet per frame, the same cost as the current running animation.
4. **Prop shape.** `remainingMs` stays for the label, which the screen ticks, and `endsAt` is added. `TrackingExerciseSet.timer` picks `endsAt` too. The screen passes `timer.endsAt` when running. Deriving the label from `endsAt` as well would mean a second clock in the component; not needed here.
5. **Known bug first.** The C-T test asserting the fill from `endsAt` is added as `test.failing` with KB-17 before the fix, and then made normal with the entry removed, per the project's known-bug workflow. This can collapse into one commit if done in one go; either way the register ends clean.
6. **Ordering with `rest-timer-final-countdown`.** Land this change first: it is small and removes the `withTiming` that the other change's design text describes. When `rest-timer-final-countdown` is applied afterwards, its colour fade reads `progress` as before. Only its design wording ("`progress` already animates linearly") becomes "is recomputed every frame". If the other lands first, this change keeps its interpolation untouched and only swaps how `progress` is fed.

## Risks / Trade-offs

- [`Date.now()` in a worklet] → It is available in the worklet runtime (Hermes) and returns the wall clock. Check on the emulator that the bar moves smoothly, not in 1 s steps.
- [A frame callback per running timer on a long screen] → Only the shown set's `RestTimer` is mounted per card. Only one timer can run at a time (R-TRK-8), so at most one active callback.
- [Jest cannot run frames] → The tests check the initial render value and the helper. The per-frame update and the sleep case are checked on a device (tasks 3.1).
- [Merge conflict in `rest-timer.tsx`] → Small. Decision 6 sets the order.

## Migration Plan

No data change. Ships with the next build. Rollback is reverting the commit.
