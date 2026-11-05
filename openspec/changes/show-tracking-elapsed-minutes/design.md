# Design

## Context

`sessionInProgress()` already returns `startedAt` (UTC instant); `useTrackingSession` loads it but keeps only `sessionId`. The hook's `now` clock ticks every 250 ms only while a rest timer runs. `formatDuration(seconds)` ("N min", rounded, min 1) is what the session detail and day screens use for recorded durations. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:** a live, minute-granular elapsed figure beside the title, formatted exactly like recorded durations.

**Non-Goals:** pausing the clock, hours formatting ("1 h 05"), persisting anything, changing the recorded duration.

## Decisions

- **Reuse `formatDuration`** on `now − startedAt` so the live figure and the final recorded one share format and rounding (a session recorded as "45 min" was shown "45 min" at the end). Alternative: floor to whole minutes, rejected as inconsistent with the stored display.
- **Keep `startedAt` in the hook's loaded state** (from `sessionInProgress()`), not a second query.
- **Separate slow clock**: a 1 s interval (while the screen is focused and a session is loaded) updating a dedicated state, rather than reusing the 250 ms rest-timer tick, which stops when no timer runs. Alternative: schedule to the next rounding boundary; rejected as more code for no visible gain. Re-rendering once a second is cheap; the figure is computed from `Date.now()` so a backgrounded app is correct on return.
- **Placement**: a header row holding the title (flex, may wrap) and the figure as secondary text at the right/after it; the `ThemedText` title stays the screen's title.

## Risks / Trade-offs

- [Extra 1 s re-render of the whole screen] → keep the clock state in a small header component so only it re-renders.
- [Device clock changes make the figure jump] → `durationSeconds`-style clamping to ≥ 0 via `formatDuration`'s minimum of 1.
