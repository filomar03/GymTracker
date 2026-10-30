# Proposal

## Why

With the weight axis anchored at 0 kg, a lifter whose weights sit between 60 and 80 kg sees both lines squeezed into the top third of the plot, so progress is hard to read. Separately, dragging to scrub through sessions only works when tooltips are already open and the finger starts on the selected session, which makes the gesture hard to discover and awkward to start.

## What Changes

- The weight axis no longer starts at 0 kg. Its minimum (and baseline) becomes the largest multiple of 5 kg **strictly below** the lowest average weight plotted in the graph, never below 0 kg. The top stays the smallest multiple of 5 kg strictly above the heaviest weight; labels sit at the minimum, the midpoint and the top.
- A horizontal drag that starts anywhere in a (non-dense) graph's plot area now selects the session nearest to the finger, opening its tooltips even when none were open, and then follows the finger until it lifts. It no longer matters where the drag starts or whether a selection exists.
- `guidelines/SPEC-LLM-v2.md` (R-CMP-GRAPH-3, R-CMP-GRAPH-9 and the swipe text of R-SESS-1) is updated in the same change.

Out of scope: changing taps, tooltip placement, dense graphs (still no touch handling), the date range and cut controls, and any per-graph axis setting.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `progress-and-navigation`: the "Graphs view" requirement changes: the weight axis range (floor at the multiple of 5 below the lowest average) and the drag gesture (starts anywhere, opens tooltips).

## Impact

- Code: `src/components/progress-graph.tsx` (axis range and ticks, drag callbacks and doc comment). No service, schema or dependency change.
- Docs: `guidelines/SPEC-LLM-v2.md`; the `add-test-suite` catalogue entries C-G04 (axis) and C-G10 (drag) describe the old behaviour and need updating if that change is still unarchived.
- Ordering: this change edits the "Graphs view" requirement as rewritten by the in-flight `graph-chronological-axis` change, so that change should be archived first; otherwise the two deltas conflict on the same requirement.
