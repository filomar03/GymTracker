# Proposal

## Why

The yellow dots that mark the opened session in the Graphs view were not wanted after all: the session should be recognisable by size, not by a different colour. Separately, the graphs show no numbers for individual points, so the exact weight of a session can only be guessed from the axis.

## What Changes

- The opened session's points are drawn with a bigger dot in the line's own colour (blue on the average line, red on the heaviest line), no longer yellow.
- The legend's yellow "Current session" entry is removed; the legend names only the two lines.
- Tapping a dot opens a tooltip right next to it with its series name and exact kg value (heaviest above its dot, average below). When a session's red and blue dots are too close to tap separately, tapping either opens both, the heaviest one stacked above the average one. The tooltips always stay inside the plot area.
- The tooltips close when the user taps the same dot again, taps anywhere else, or taps another dot (which opens its tooltip instead). At most one dot's tooltip, or one session's pair, is open across all graphs of the list.
- Vertical drags over a graph keep scrolling the list.

## Capabilities

### New Capabilities

### Modified Capabilities
- `progress-and-navigation`: the "Graphs view" requirement changes how the opened session is marked (bigger dot instead of yellow), drops the "Current session" legend entry, and gains tap-to-show weight tooltips.

## Impact

- `src/components/progress-graph.tsx`: dot size and colour, legend entry removal, tappable sessions, stacked tooltip rendering kept inside the plot area.
- `src/components/graphs-view.tsx`: owns the single selected-dot state and the tap-elsewhere dismissal.
- Specs: `openspec/specs/progress-and-navigation/spec.md` (and the guidelines SPEC files if they describe the yellow marker).
- No new dependencies.
