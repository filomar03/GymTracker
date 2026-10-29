# Proposal

## Why

The tracking screen (`src/app/workouts/tracking/[programId].tsx`) is a 521-line single file. About 90 lines are render and styles; the rest is pure timer helpers (~150 lines) and a large block of state, refs, effects and handlers. Mixed together, the file is hard to read and the pure logic cannot be reasoned about or tested on its own.

## What Changes

- Move the pure timer and seed helpers and their types (`TimerState`, `Timers`, `Loaded`, `isOver`, `isFinished`, `anyTimer`, `canActOn`, `withTimer`, `withSets`, `silenced`, `timersFit`, `outsideRange`, `initialSeed`, `idleTimers`, `timerKeyFor`) into `src/utils/tracking-timers.ts`.
- Move the screen's state, refs, effects and handlers into a `useTrackingSession(planId)` hook in `src/hooks/use-tracking-session.ts`.
- Reduce the route file to a thin view: read the route param, call the hook, render.
- No behaviour change: same UI, same service calls, same timer semantics, same cache lifetime.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is a pure refactor; the change declares `skip_specs`.

## Impact

- `src/app/workouts/tracking/[programId].tsx` (shrinks to roughly 100-150 lines), new `src/utils/tracking-timers.ts` and `src/hooks/use-tracking-session.ts`.
- No service, schema, dependency, or spec/guideline changes (`SPEC-LLM.md` and `SPEC.md` stay as they are because behaviour is unchanged).
