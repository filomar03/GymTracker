# Proposal

## Why

On the session detail Graphs tab the opened session is marked twice: yellow points on both lines and a yellow vertical line across the plot. The yellow points already identify the session, and the vertical line adds clutter, especially where it crosses the blue/red lines and gridlines.

## What Changes

- Remove the yellow vertical line that marks the opened session on each graph (R-SESS-3).
- Keep the opened session's points yellow at normal size, and keep the yellow "Current session" legend entry on graphs that have a point for it.
- Update `guidelines/SPEC-LLM.md` (R-SESS-3) and `guidelines/SPEC.md` (session detail, Graphs tab) accordingly.

## Capabilities

### New Capabilities
<!-- None -->

### Modified Capabilities
- `progress-and-navigation`: the "Graphs view" requirement no longer draws a vertical line for the opened session; yellow points and the legend entry remain the only marker.

## Impact

- `src/components/progress-graph.tsx`: drop the vertical `Line` and update the component doc comment.
- `guidelines/SPEC-LLM.md`, `guidelines/SPEC.md`: wording of the Graphs tab.
- No data, service or dependency changes.
