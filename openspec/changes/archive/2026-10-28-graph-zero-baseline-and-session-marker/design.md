# Design

## Context

`ProgressGraph` (`src/components/progress-graph.tsx`) is a presentational SVG
graph. Its y scale is `[min(average), max(max)]` with a ±1 pad when they are
equal, three ticks, and the viewed session (`currentIndex`) is shown with
enlarged dots. `GraphsView` already builds points from
`getExerciseHistory(planId, exerciseId)`, which returns every set across the
whole plan chain, so newer sessions are already included. See proposal.md.

## Goals / Non-Goals

**Goals:**
- y axis fixed to start at 0 kg; nothing drawn below the baseline.
- Vertical marker at the opened session's x position.

**Non-Goals:**
- No change to the service layer, x spacing (sessions stay equally spaced),
  the two metrics, the blue and red colors, or solid/dotted rules.
- No touch handlers, so vertical drags keep scrolling the parent list.

## Decisions

- **Scale**: `yMax = max(point.max)`; if `yMax <= 0` use 1 so an all-zero
  exercise still has a drawable range. `y(w) = top + (1 - w / yMax) * plotH`.
  Ticks are `0`, `yMax / 2`, `yMax`. Alternative: round-number ticks via a
  "nice scale" helper; rejected as extra code for no requirement, the
  existing tick labels already use `formatWeight`.
- **Baseline**: the `0` tick's grid line is the bottom of the plot and is
  drawn slightly stronger than the other grid lines so it reads as the base.
  Alternative: add bottom padding so the lowest dot is not clipped; not
  needed, since dots at 0 sit on the line within the existing bottom padding
  (28 px).
- **Marker**: a `Line` from the top to the bottom of the plot at
  `x(currentIndex)`, drawn before the series so lines and dots sit on top,
  in the theme's secondary text color. The enlarged dots for the current
  session are kept unchanged: the line is only an aid to see where the
  session lands, and does not replace any dot. Rendered only when
  `currentIndex >= 0`.
- **Red offset**: a fixed `RED_OFFSET = 3` px subtracted from the y of every
  red point and segment, so red always sits just above blue. Alternative:
  shift only points where average equals max; rejected because it kinks the
  red line and reads as a data change.
- **Current-session color**: one `YELLOW` constant (amber, about `#f5b301`,
  readable on light and dark backgrounds). The vertical line uses it and is
  drawn under the series; the current-session dots (both lines) are drawn
  enlarged and filled yellow, on top. This supersedes the secondary text
  color for the marker above.
- **Legend**: a yellow "Current session" entry after "Average" and
  "Heaviest", rendered only when `currentIndex >= 0`.
- **Point lookup**: unchanged, `GraphsView` already computes `currentIndex`
  from `own && date === startedAt`.

## Risks / Trade-offs

- [Flat lifts look flat because the scale now starts at 0] → intended by the
  request; the line and dots remain readable.
- [Vertical line hidden behind dots at the same x] → drawn first, dots
  overlay it.
- [Red reads slightly heavier than its true value] → 3 px is small next to
  the plot height; accepted to keep both lines visible.
- [Pure yellow is hard to see on a white background] → amber shade.
- [Opened session has no sets for the exercise] → `currentIndex` is -1, so no
  line; covered by a spec scenario.
