# Tasks

## 1. Conditional red offset

- [x] 1.1 In `src/components/progress-graph.tsx`, replace the series-level `offset` with a per-point red offset (`RED_OFFSET` only when `y(average) - y(max) < RED_OFFSET`), and a single `pointY(p, key)` used by line segments, dots, hit circles, `select` and tooltip placement. Verify: `npx tsc --noEmit` passes and no `offset` field remains in `SERIES`.
- [x] 1.2 Update the component's doc comment (red "drawn `RED_OFFSET` px high" → only when close). Verify: comment matches the spec delta wording.
- [x] 1.3 Check visually in the running app (`npx expo start`): a session with equal average/heaviest shows red 3 px above blue; a session with clearly different weights shows red at its true position, with the line between them slightly slanted but continuous.

## 2. Session selection and dots

- [x] 2.1 Remove the selection ring from the first pass (`RING`, `ringR`, the ring circles) and pass `dotR` back to `placeTooltips`. Verify: no `RING` or `ringR` remains in `progress-graph.tsx`.
- [x] 2.2 Make the selection per graph (decision 3): `ProgressGraph` takes `selected: number | null` and `onSelectedChange(point | null)` and decides toggling itself; `graphs-view.tsx` keeps one selected session per graph, wraps each card in a `Pressable` that closes its graph's tooltips, keeps the list's `Pressable` closing every graph's, and clears all on switch change. Verify: `npx tsc --noEmit` passes; tooltips stay open on two graphs at once; tapping a card's title, legend or axis labels closes only that graph's; tapping between cards closes all; changing the switch closes all.
- [x] 2.3 Draw a point's two dots only when it is `currentIndex`, the selected point, or the graph's only point. Verify: with no tooltip open only the opened session's dots show; selecting a session shows both its dots and closing hides them (except the opened session's); a single-session graph shows its dots.

## 3. Plot area, tooltips and axis

- [x] 3.1 Replace the `Pressable` around the whole `Svg` with the plot-area overlay (decision 5), selecting the nearest session by the overlay's `locationX`, and check that `locationX` is relative to the overlay. Verify: tapping anywhere in the plot area, at any height, selects the horizontally nearest session; tapping again nearest to the selected session closes; tapping nearer to another session moves the tooltips there; tapping the axis or date labels selects nothing; vertical drags in the plot area still scroll the list.
- [x] 3.2 Open both tooltips for the selected session (decision 6): separate only when the points are at least `BOTH_WITHIN` apart and neither box overlaps the other or covers the other dot, otherwise one stacked pair. Verify: a far-apart session shows two tooltips at their own points; a close pair is stacked; a session whose red point is near the top with blue 24–40 px below shows a stacked pair with both dots visible; tooltips of the first/last session and near the top/bottom stay inside the plot area with Heaviest above Average.
- [x] 3.3 Top the weight axis at the smallest multiple of 5 strictly above the heaviest weight, label only 0, half and top, and drop the guide lines except the baseline (decision 8). Verify: heaviest 53.75 → labels "0 kg", "27.5 kg", "55 kg"; heaviest 50 → top 55; all-zero → "0 kg", "2.5 kg", "5 kg" with the lines on the baseline; only the baseline line is drawn.

## 4. Drag and swipe

- [x] 4.1 Move the `GestureDetector` from the graph box to the plot-area overlay and make its pan drag the selection (decision 7), after checking the react-native-gesture-handler v3 docs for `runOnJS` and the pan event fields. Verify on device: with a graph's tooltips open, a horizontal drag starting nearest to the selected session moves the selection with the finger and keeps the last one on release; a drag starting nearer to another session, or on a graph with no tooltips open, changes nothing; neither switches tabs nor toggles on release; a horizontal swipe starting on a graph's axis labels, a card's title, the switch row or between cards slides to Replay; vertical drags in the plot area scroll the list.
- [x] 4.2 Update the doc comments: `ProgressGraph` (plot area, dots, tap and drag by x, both tooltips and when they stack, axis), its `selected` / `onSelectedChange` props, the pan constant, and `GraphsView` (one selection per graph, card and list closing). Verify: comments match the spec delta.

## 5. Specs and checks

- [x] 5.1 Update `guidelines/SPEC-LLM.md` R-SESS-1 (a swipe that starts in a graph's plot area does not switch tabs) and R-SESS-3 (axis top at the next multiple of 5 with three labels and no guide lines; plot area; dots only for the opened and selected session and single-session graphs; taps and drags by x in the plot area; both tooltips and when they stack; per-graph tooltips and their closing rules; swipe in the plot area; replace the selected-dot outline wording added in the first pass), and the matching parts of `guidelines/SPEC.md` (the Graphs paragraph and the tab-swipe sentence). Verify: both files describe the same behavior as the delta spec.
- [x] 5.2 Run `npx expo lint` and `npx tsc --noEmit`, and `openspec validate graph-selected-ring-and-conditional-offset`. Verify: all pass.
