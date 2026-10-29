# Proposal

## Why

On the Graphs view the red (heaviest) line is always drawn 3 px above its true position, so even when the red and blue points are far apart the red line looks slightly off the weight it represents. The offset only exists so red stays visible where it coincides with blue.

Every session is also drawn as a dot on both lines, which clutters the graph, and once a tooltip is open nothing shows which dot it belongs to, which is ambiguous when dots sit close together. Tapping one dot shows only that line's weight, so reading a session takes two taps, and hitting a small dot is fiddly. Browsing sessions means tapping them one by one, and only one graph of the list can show a tooltip, so two exercises cannot be compared side by side.

The weight axis tops out at the exact heaviest weight, so its labels are uneven values (e.g. 53.75 kg and 26.875 kg), and its grey guide lines add clutter.

Finally, a horizontal swipe on a graph slides the session screen to the Replay tab, which is easy to trigger by accident while reading or tapping a graph.

## What Changes

- Only the opened session's points are drawn as dots (bigger, as now). Other sessions get no dot; a session's two dots appear while its tooltips are open. A graph with a single session keeps its dots so it is never empty. No outline or ring marks the selection: the dots appearing do.
- A graph's plot area (the rectangle in which points can be plotted, between the axis labels and down to the baseline) is its only touch target. Tapping anywhere in it selects the session whose point is horizontally nearest to the tap; the tap's height and which line was tapped, if any, do not matter.
- A selected session always opens both tooltips: Heaviest right above its red point and Average right below its blue point, each placed as a tapped dot's tooltip is placed today. When the two points are less than 24 px apart, or the two tooltips would overlap or one would cover the session's other dot, they are stacked together exactly as the close-pair tooltips are today.
- Tooltips are per graph: several graphs can have one session's tooltips open at the same time. A graph's tooltips close when its plot area is tapped again nearest to the selected session or when its card is tapped outside the plot area; tapping nearest to another session moves them. Tapping the list outside every card, or changing the "Include other versions" switch, closes them on every graph.
- While a graph has tooltips open, a horizontal drag that starts in its plot area nearest to the selected session moves the selection with the finger, always to the horizontally nearest session.
- The weight axis tops out at the smallest multiple of 5 kg above the heaviest weight and is labelled only at 0, halfway and the top; the grey guide lines go, the baseline stays.
- The red line's 3 px upward offset is applied to a session's red point only when the red and blue points of that session are less than 3 px apart (the offset itself). When they are 3 px or more apart, red is drawn at its true position.
- A horizontal swipe that starts in a graph's plot area no longer switches the session's tabs. Swipes elsewhere on the Graphs tab, including a graph's axis labels, still do, and vertical drags on a graph still scroll the list.
- SPEC-LLM.md (R-SESS-1, R-SESS-3) and SPEC.md are updated to match.

## Capabilities

### New Capabilities

### Modified Capabilities
- `progress-and-navigation`: the "Graphs view" requirement changes: only the opened and the selected session are drawn as dots; taps and drags act only in the plot area and select by horizontal position; both tooltips of a session open (stacked when close, overlapping or covering a dot); tooltips are per graph; the weight axis tops out at the next multiple of 5 kg with three labels and no guide lines; the red line is lifted only where it would otherwise sit within 3 px of the blue one; and a horizontal swipe in a plot area does not switch tabs.

## Impact

- `src/components/progress-graph.tsx`: dots, plot-area touch overlay (taps and the drag/swipe-blocking pan), tooltip placement, axis; the selection ring added in this change's first pass is removed.
- `src/components/graphs-view.tsx`: one selection per graph, closed per card or for every graph.
- `guidelines/SPEC-LLM.md` (R-SESS-1, R-SESS-3), `guidelines/SPEC.md`, and the delta of `openspec/specs/progress-and-navigation/spec.md` at archive.
- No data, API or dependency changes.
