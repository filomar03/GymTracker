# Design

## Context

`ProgressGraph` (`src/components/progress-graph.tsx`) draws, when `currentIndex >= 0`, a 1px yellow `Line` from the top to the bottom of the plot at the opened session's x position, behind the series. The opened session's dots and the "Current session" legend entry are drawn independently of that line. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- Remove the vertical marker; keep yellow dots and the legend entry unchanged.

**Non-Goals:**
- Making the yellow dots larger or otherwise more prominent.
- Any other graph change (axes, colors, solid/dotted segments).

## Decisions

- **Delete the line, keep `currentIndex`.** Only the `currentIndex >= 0 && <Line …/>` block goes; `currentIndex` still drives the dot colors and the legend, and `YELLOW` stays in use. The `Line` import remains (series segments and gridlines use it). Update the component's doc comment and the `YELLOW` comment to drop the "marker" wording.

## Risks / Trade-offs

- The opened session is slightly less visible where its dots overlap other points → acceptable; the user asked for dots only, and dot size stays normal per the existing requirement.
