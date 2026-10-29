# Design

## Context

`progress-graph.tsx` draws two series (`SERIES`: red "max", blue "average"). Before this change every session was drawn as a dot with an invisible tap circle, a tap selected one dot, red carried a fixed 3 px `RED_OFFSET`, and the weight axis topped out at the heaviest weight with grey guide lines at half and top. The earlier implementation passes of this change already: made the red offset per point through a single `pointY(p, key)`; removed the selection ring of the first pass; drew dots only for the opened, selected or only session; replaced the tap circles with a `Pressable` around the whole `Svg` (which ignores touches) selecting the horizontally nearest session; opened both tooltips (separate, or one stacked pair); and wrapped the whole graph box in a no-op `usePanGesture` that blocks the tab pager. `graphs-view.tsx` holds one `{ graph, point }` selection for the whole list and clears it from a `Pressable` behind the cards. The session screen's tabs live in `SwipePager` (react-native-gesture-handler 3.3.0 `usePanGesture`, `activeOffsetX` ±15, `failOffsetY` ±10). See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- One place that decides a point's red offset, so lines, dots and tooltips never disagree.
- Dots only for the opened session and the selected session; the selected session's dots appearing is the selection marker.
- All touch handling of a graph confined to its plot area and driven by horizontal position only: taps select or close, drags move the selection, and swipes there never move the pager.
- One selection per graph, closable per card or for the whole list.
- A weight axis with round labels and no guide lines.

**Non-Goals:**
- Changing `BOTH_WITHIN` (24 px), `placeTooltips`' rules, dot sizes or colours.
- Smoothing the transition between offset and no offset, or animating the selection while dragging.
- Changing the pager's thresholds or how swipes outside the plot areas behave.

## Decisions

1. **Per-point offset.** A helper `redOffset(p)` returns `RED_OFFSET` when `y(p.average) - y(p.max) < RED_OFFSET`, else `0`. `max >= average` always, so the difference is non-negative; equal weights (difference 0) still get the full lift, a 2.9 px gap still gets lifted by 3 px (red ends 5.9 px above blue), a 3 px gap gets no lift. Alternative considered: lifting only by the missing amount (`RED_OFFSET - gap`) so red always ends exactly 3 px above blue; rejected because the request is on/off and it would make red wander off its true value for any small gap.
2. **Single source of position.** `pointY(p, key)` returns `y(p[key])` minus the red offset for `max`. Segments, dots, the close-points check and tooltip placement all use it. Line segments use each end's own offset, so a segment between a lifted and an unlifted point is slightly slanted; accepted since the lift is only 3 px.
3. **One selection per graph, decided by the graph.** `ProgressGraph` takes `selected: number | null` and `onSelectedChange(point: number | null)`, and computes the next value itself: a tap whose nearest session is `selected` gives `null`, any other tap gives the nearest session, a drag gives the nearest session as the finger moves. `graphs-view.tsx` keeps one selected session per graph (keyed by graph index), wraps each card in a `Pressable` (`accessible={false}`) that sets its graph's selection to `null`, keeps the list's `Pressable` behind the cards clearing every graph's, and clears all on switch change. Taps in a plot area are taken by the graph's own `Pressable`, so they never reach the card's. Alternative: selection as internal state of `ProgressGraph`; rejected because the parent must still close it (card taps, list taps, switch).
4. **Visible dots.** A point's two dots are drawn only when it is `currentIndex`, the selected point, or the graph's only point. They keep today's size (`CURRENT_DOT_R` for the opened session, `DOT_R` otherwise) and `own`/hollow fill. No ring: the dots appearing mark the selection. A single-point graph keeps its dots because it has no line to show otherwise.
5. **Plot-area touch overlay.** An absolutely positioned `View` covering exactly the plot area (`left: PAD.left`, `top: PAD.top`, `width: plotW`, `height: plotH`), on top of the `Svg`, holds the `GestureDetector` (decision 7) and the `Pressable`; the `Svg` keeps `pointerEvents="none"`, so touches outside the overlay (axis and date labels, legend) go to the card's `Pressable` (decision 3). In the overlay's own coordinates the nearest session is `clamp(round(locationX / plotW * (n - 1)), 0, n - 1)` (0 when `n = 1`), the nearest since sessions are equally spaced; the tap's y is ignored. Alternative: a touch target over the whole box that ignores taps outside the plot rectangle in code; rejected because ignored taps would still be swallowed instead of reaching the card's close handler, and swipes on the labels would still be blocked.
6. **Tooltip placement.** With the selected session's points `redY = pointY(p, "max")`, `blueY = pointY(p, "average")` and dot radius `r`:
   - Single boxes are placed as if each dot had been tapped alone: Heaviest with `placeTooltips(cx, redY, redY, r, 1, false, area)`, Average with `placeTooltips(cx, blueY, blueY, r, 1, true, area)`.
   - They are kept separate only when the points are at least `BOTH_WITHIN` apart, the Heaviest box ends above both the Average box and the top of the blue dot (`blueY - r`), and the Average box starts below the bottom of the red dot (`redY + r`). Boxes are centred on the dots' x (clamped to the plot area, still spanning it), so a vertical test is enough.
   - Otherwise one stacked block, exactly as today's close pair (`placeTooltips(cx, redY, blueY, r, 2, false, area)`).
   The result is the shared `left` and one `top` per series in SERIES order, so Heaviest always ends above Average. Alternative: nudging boxes apart; rejected as a new placement rule when stacking already exists.
7. **Drag on the plot area.** The overlay's `GestureDetector` carries one horizontal pan (`usePanGesture`, `activeOffsetX` ±10, below the pager's ±15, `failOffsetY` ±10, `runOnJS: true` so its callbacks run on the JS thread and can read `selected` and call `onSelectedChange` directly). On activation it records whether the drag started nearest to the selected session (start x = current x − translation, in overlay coordinates); if so, each update selects the session nearest to the finger's x, calling `onSelectedChange` only when it changes. Otherwise it changes nothing. Either way its activation cancels the pager's pan (gestures sharing a pointer are exclusive unless related; checked in the installed 3.3.0 orchestrator) and the `Pressable`'s press (`cancelsJSResponder` defaults to true), so no tab switch and no toggle on release; vertical drags fail it and scroll the list. Check the v3 event field names (`x`, `translationX`) during apply. Alternatives: worklet callbacks scheduled back with `runOnJS` like `SwipePager`, more ceremony for a JS-side state update; a separate scrub gesture composed with the blocker, unneeded since one pan does both.
8. **Axis.** `top = (Math.floor(max / 5) + 1) * 5`, strictly above the heaviest weight (50 → 55, 53.75 → 55, 0 → 5, which also replaces the all-zero fallback of 1). The y scale uses `top`; labels are drawn at 0, `top / 2` and `top`; only the baseline line is drawn. Alternative: `Math.ceil(max / 5) * 5` (50 → 50); rejected, the top must be strictly greater.

## Risks / Trade-offs

- [Red line height jumps at the 3 px threshold as weights change] → accepted; the lift is tiny and only compensates overlap.
- [Without dots, sessions are visible only as the lines' bends] → accepted; any tap in the plot area finds the nearest session and its dots appear with the exact weights.
- [Separate tooltips overlap or hide a dot near the plot's top or bottom] → stack them (decision 6).
- [Tapping a plot area can close its tooltips only nearest to the selected session] → accepted; the card outside the plot area closes them too.
- [The first and last sessions sit on the overlay's left and right edges, so a tap just outside closes instead of selecting] → accepted; it is the plot area the user defined.
- [While a drag is active the list cannot scroll] → accepted; the pan only activates on horizontal movement, vertical drags fail it first.
- [`locationX` / the pan's `x` may not be relative to the overlay] → verify during apply; otherwise use `pageX` minus the overlay's measured page position.
