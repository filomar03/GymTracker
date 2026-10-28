# Proposal

## Why

Session-detail graphs scale the y axis to the data (min to max), so a flat or
slowly rising lift looks dramatic and the zero weight is never visible. The
viewed session is only marked by slightly larger dots, which is easy to miss
when the user opens an old session and the graph also shows newer ones.

## What Changes

- The y axis of every graph always starts at 0 kg, which is the baseline; no
  value or tick is ever drawn below it. The top of the axis is the heaviest
  recorded weight of the exercise.
- Each graph keeps plotting one point per session of the exercise across the
  whole plan chain, including sessions newer than the opened one (already the
  case; now an explicit requirement).
- The opened session is additionally marked with a vertical line at its x
  position, in every graph that has a point for it. The enlarged dots for
  that session stay as they are; the line only makes clear where the
  session lands.
- The red (heaviest) line and its dots are always drawn about 3 px above
  their true position, so where the average equals the heaviest both lines
  stay visible instead of blue covering red.
- The vertical line and the opened session's dots on both lines are yellow
  (still enlarged), and the legend gains a yellow "Current session" entry on
  graphs that have a point for the opened session.
- An exercise whose recorded weights are all 0 still draws a graph, with the
  line on the baseline.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `progress-and-navigation`: the "Graphs view" requirement changes its axis
  rule (zero baseline) adds a yellow vertical line and yellow dots marking the opened session
  with a matching legend entry, and draws the red line slightly above the
  blue one.

## Impact

- `src/components/progress-graph.tsx`: y scale, ticks, yellow vertical
  marker and current-session dots, red line offset, legend entry.
- `src/components/graphs-view.tsx`: no behavior change expected; it already
  passes the full chain history and the current index.
- `guidelines/SPEC-LLM.md` (R-SESS-3) and `guidelines/SPEC.md` (Graphs tab):
  updated in the same change, as the project requires.
- No service, schema or dependency changes.
