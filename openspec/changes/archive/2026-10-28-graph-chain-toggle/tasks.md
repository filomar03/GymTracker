# Tasks

## 1. Include-other-versions switch

- [x] 1.1 In `src/components/graphs-view.tsx`, add an `includeOther` state (default `true`) and a fixed row above the `ScrollView` with a `Switch` (from `react-native`, `Accent` track) labelled "Include other versions"; changing it sets the state and clears the tooltip selection. Verify: the switch shows above the graphs and is on every time a session's Graphs tab is opened, also after turning it off on a previous visit
- [x] 1.2 When the switch is off, pass each graph only its `own` points and compute `currentIndex` on the shown points. Verify on a plan with an earlier version: the graph shows only this version's sessions, all solid, the axis and date labels rescale to them, the opened session's dots are still bigger, and turning the switch back on restores the dotted earlier sessions and the original axis
- [x] 1.3 Show "No recorded weights on this version" when the switch is off and an exercise has chain points but none of this version, keeping "No recorded weights yet" for an exercise with no points in the chain. Verify both messages on a device or emulator
- [x] 1.4 Verify that with a tooltip open, changing the switch closes it, and that tapping the switch row does not open or move a tooltip
- [x] 1.5 Update the `GraphsView` doc comment, R-SESS-3 in `guidelines/SPEC-LLM.md` and the matching Graphs passage in `guidelines/SPEC.md` for the switch, its default, the version-only mode and the new empty message. Verify: both files describe the switch and `grep -n "Include other versions"` finds it in each

## 2. Wrap-up

- [x] 2.1 Run `npx tsc --noEmit` and `npx expo lint` and verify both pass with no new errors
