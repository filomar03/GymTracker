# Design

## Context

All three screens hold `undefined` state, return `null`, and load in `useFocusEffect`, which runs after the first commit. The tracking load (`useTrackingSession`) also fills caches, requests a scroll and records expired timers (a write), and its focus cleanup ends the alarm.

## Goals / Non-Goals

**Goals:** content in the first shown frame, one read per open, same reload and error behaviour.

**Non-Goals:** asynchronous loading, preloading screens before the tap, caching between visits.

## Decisions

- **Load in `useLayoutEffect` on mount.** In the New Architecture, state set there is rendered before the frame is shown. The focus effect then skips its first run and keeps reloading on later focuses. Both sit in one shared hook, which also passes through the focus cleanup (tracking's `leave`).
  - A `useState` initializer (as Edit plan does): rejected. Tracking's load writes to the database, and the error dialog cannot be raised during render.
  - Loading in both places: rejected, it reads twice and re-renders the whole screen, graphs included, mid-animation.
- **`router.prefetch`:** rejected earlier; tracking has no session before the tap and the calendar has many possible targets.

## Risks / Trade-offs

- [The reads and the build now happen before the slide starts, so the tap may feel slower to respond] → change 2 removes the largest part for sessions; change 4 addresses tracking. Judged on the phone.
- [A deep link mounts a screen that is not focused] → it loads on mount, and the skipped first focus run shows the same data.
