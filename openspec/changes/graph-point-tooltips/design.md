# Design

## Context

`ProgressGraph` (`src/components/progress-graph.tsx`) is a presentational react-native-svg graph with no touch handlers, so vertical drags scroll the parent list. The opened session is currently marked with yellow dots (`YELLOW`, `currentIndex`) and a yellow legend swatch. `GraphsView` renders one `ProgressGraph` per exercise inside a `ScrollView`. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- Bigger same-colour dot for the opened session; the legend loses its "Current session" entry.
- Tapping a dot opens its tooltip right next to it; when a session's two dots are too close to tap separately, either opens both, stacked heaviest above average. Kept inside the plot area, with the three closing rules and at most one dot's tooltip (or one session's pair) open across all graphs.
- Keep vertical scrolling over graphs working.

**Non-Goals:**
- Showing the tooltip on hover/long-press or for the line segments.
- Showing the session date in the tooltip (weight and series only).
- Changing the graph data, axis, or line styling.

## Decisions

- **Selection state lives in `GraphsView`**, as `{ graph, point, series } | null` where `series` is `"max"`, `"average"` or `"both"`, passed to each `ProgressGraph` as `selected` (its own selection or null) plus `onSelect(selection)`. `ProgressGraph` decides `"both"` at tap time: when the session's two dots are less than `2 × HIT_R` (24 px) apart, their hit circles overlap and a finger cannot pick one, so either dot selects both. Alternative: state inside each graph — rejected because opening tooltips in one graph could not close another's.
- **Dots are tappable via `onPress` on the SVG `Circle`s**, each with a larger invisible companion circle (about r=12) as the hit target, because the visible r=3.5 dot is too small to tap. Blue's hit circles are drawn last so blue wins where they overlap; close dots select `"both"` anyway. `GraphsView` toggles the selection off when the tapped selection equals the open one and replaces it otherwise. Alternative: a single `Pressable` over the graph computing the nearest dot from touch coordinates — rejected as more code and harder to keep from stealing scroll gestures; `onPress` only fires on taps, so vertical drags still reach the `ScrollView`.
- **Tap elsewhere**: a `Pressable` wrapping the list content (and the graph's SVG background) calls `onSelect(null)`. Dot presses must not bubble to it; react-native-svg `onPress` on a child does not trigger the parent `Pressable`, which will be checked on a device.
- **Tooltips are drawn inside the SVG**: each a rounded `Rect` bordered in its line's colour with a two-line `SvgText` (series label, then `formatWeight(value)` kg), about 30px tall so a stacked pair fits the 140px plot. The shown tooltips are placed as one block, centred on the dot's x, 3px from the dot: a heaviest tooltip (or a pair) right above its dot(s), an average tooltip right below its dot; if that side does not fit inside the plot area it takes the other, otherwise it is pinned to the edge of the side with more room (it may then cover the dots). The plot area is the rectangle `PAD.left`..`width - PAD.right` × `PAD.top`..`HEIGHT - PAD.bottom`; horizontal clamping uses it too, so tooltips never cover the axis labels or leave the graph. Drawn last so they sit over the lines. Alternative: an absolutely positioned `View` — rejected because SVG-drawn text keeps coordinates in one system with the dots.
- **Bigger dot**: radius 3.5 → 6 for `i === currentIndex`; fill and stroke use the series colour (hollow-for-other-version rule stays: fill is the background colour when not `own`). `YELLOW` is removed. The legend's "Current session" entry is removed; the legend names only the two lines.

## Risks / Trade-offs

- [The stacked tooltips can cover nearby dots or lines] → Placed above or below the session's dots first; clamped over them only when neither fits inside the plot area.
- [Large hit circles may swallow the start of a scroll drag] → `onPress` fires only on a tap; verify scrolling by dragging from a dot on a device.
- [Tooltips near an edge would leave the plot] → Clamp the group inside the plot area, horizontally and vertically.
