# Design

## Context

`TrackingScreen` keeps `loaded`, `timers` and `now` in state, mirrors `loaded` and `timers` in refs (`loadedRef`, `timersRef`) for callbacks that run outside a render (the 250 ms tick, focus/blur, AppState, volume key), and persists timers in a module-level `timerCache` keyed by session id and start time. Callbacks are `useCallback`s that depend on those refs, not on state. The project has no test runner configured. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- A route file that is a thin view.
- Pure logic isolated in a module with no React or native imports beyond types and `sliderRange`.

**Non-Goals:**
- Any behaviour, UI or service change.
- Splitting the hook into several smaller hooks.
- Touching `tracking-exercise.tsx` / `tracking-set-row.tsx`.
- Adding a test framework.

## Decisions

- **Two-step extraction, in order**: first the pure helpers to `src/utils/tracking-timers.ts`, then the hook. The first step is independently safe and verifiable; if the second is judged too risky, the change can stop after it.
- **Helpers move verbatim**: same names, signatures and comments. `timerCache` moves with them (it is module state the hook needs; keeping it next to `timerKeyFor`/`idleTimers` keeps its doc comment attached) and is exported only as far as the hook needs.
- **One hook, not several**: the handlers all read and write `loaded` and `timers` through the same refs and setters, so splitting them would mean threading those through parameters with no gain in clarity. The hook owns state, refs, effects and handlers and returns what the render uses: `loaded`, `timers`, `now`, and the handlers (`handleRepsChange`, `handleWeightChange`, `handleTimerStart`, `handleTimerSkip`, `stopRinging`, `setFeedbackText`, `commitFeedback`, `clearFeedback`, `handleComplete`).
- **Move, don't rewrite**: keep the ref-mirroring setters, dependency arrays, effect order and the "write refs together with state" invariant exactly as they are, so stale-closure behaviour is unchanged. Effect declaration order is preserved because the order of mount/cleanup is part of the behaviour.
- **Route file keeps render and styles**: it keeps the per-exercise mapping to `TrackingExerciseSet[]` and the JSX, since that is presentation and small.
- **Hook location**: `src/hooks/` (existing home of `use-*` hooks), pure helpers in `src/utils/` (next to `array.ts`, `weight.ts`).

## Risks / Trade-offs

- [Subtle behaviour change from a changed effect or dependency order] → Move code unchanged; review the diff as a move; manually run a session end to end after each step.
- [Hook's return surface is large] → Accepted; it mirrors what the view uses today. Revisit only if it becomes unwieldy.
- [No automated tests to catch regressions] → Verification is typecheck, lint and a manual run through the timer scenarios; adding a test runner is out of scope.
