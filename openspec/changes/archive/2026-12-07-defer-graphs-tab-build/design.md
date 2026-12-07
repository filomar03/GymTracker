# Design

## Context

`SessionScreen` passes `ReplayView` and `GraphsView` to `SwipePager`, which keeps every page mounted. `GraphsView` runs `useExerciseGraphs` (synchronous reads per exercise) when it mounts.

## Goals / Non-Goals

**Goals:** keep the Graphs work out of the push animation.

**Non-Goals:** making the graphs themselves cheaper; changing `SwipePager`.

## Decisions

- **Mount `GraphsView` when the transition has ended or the Graphs tab is selected, whichever is first.** Until then the page is an empty view of the same width.
  - Mount only on first selection: rejected, a swipe would drag in an empty page until the finger lifts.
- **`useAfterTransition()` hook:** returns false, then true on the navigator's `transitionEnd` (with `closing` false) or after a 350 ms fallback, and never goes back. The fallback covers links and initial routes, where no transition runs. 350 ms is above the 200 ms push of change 1 and below the 400 ms the test helper `settle()` advances.
  - `InteractionManager`: not used; the native stack does not report to it.
- **Call the hook in `SessionScreen`**, which mounts with the push, not in the child that appears after loading.

## Risks / Trade-offs

- [The build now happens just after arrival and may delay a very early scroll or tap] → short, and no worse than today's mid-animation cost; judged on the phone.
- [The fallback fires during a slow transition] → the cost is then what it is today.
