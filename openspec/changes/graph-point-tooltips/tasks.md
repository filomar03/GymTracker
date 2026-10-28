# Tasks

## 1. Bigger current-session dot

- [ ] 1.1 In `src/components/progress-graph.tsx`, remove `YELLOW`, draw the `currentIndex` dots with radius 6 in their series colour (keeping the hollow style for other-version points), and verify in the app that the opened session's dots are bigger and blue/red on a session's Graphs tab
- [ ] 1.2 Remove the "Current session" legend entry and its swatch style, and verify the legend of a graph with the opened session's point shows only "Average" and "Heaviest"
- [x] 1.3 Update the doc comment of `ProgressGraph` and the graph passages of `guidelines/SPEC.md` and `guidelines/SPEC-LLM.md` for the bigger dots, the removed legend entry and the per-session stacked tooltips, and verify with `grep -ri yellow` and `grep -i "current session"` that no stale mentions remain for the graph

## 2. Tap-to-show tooltips

- [ ] 2.1 Add `selected` (dot selection) and `onSelect(selection)` props to `ProgressGraph`, enlarged invisible hit circles on every dot that select that dot, or both dots of the session when they are less than 24 px apart, and in-SVG tooltips (label and weight in kg; heaviest right above its dot, average right below; a pair stacked Heaviest above Average) clamped inside the plot area; verify tapping a far-apart dot shows only its tooltip next to it, tapping close dots shows "Heaviest 65 kg" above "Average 62.5 kg", and that for the first and last session and for dots near the top or bottom the tooltips stay inside the plot area
- [ ] 2.2 In `src/components/graphs-view.tsx`, hold the single selection across graphs, toggle on tapping the same dot (either dot of a "both" session), replace on tapping another dot (also in another graph), and clear on a tap elsewhere via a `Pressable` around the list content; verify each of the three closing rules on a device or emulator
- [ ] 2.3 Verify that dragging vertically starting on a dot or the graph still scrolls the list and does not open a tooltip

## 3. Wrap-up

- [x] 3.1 Run `npx tsc --noEmit` and `npx expo lint` and verify both pass with no new errors
