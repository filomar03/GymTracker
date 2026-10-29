# Proposal

## Why

The Graphs tab of a session (R-SESS-3) always plots every session of the exercise across the whole plan chain. That is useful for the long view, but when a newer version changed the plan (e.g. different rep ranges), the user cannot see the progress of just this version without the other versions' points stretching the axis and crowding the graph.

## What Changes

- The Graphs tab gets one switch, labelled "Include other versions", above the list of graphs. It applies to every graph of the list.
- On (the default every time the screen opens): unchanged behaviour, every session of the chain is plotted, other versions on dotted segments.
- Off: each graph plots only the sessions of the opened session's own plan version, so every segment is solid. The weight axis rescales to those points, the dates under the graph are those of the first and last plotted session, and the opened session's bigger dots stay marked.
- With the switch off, an exercise with no recorded sets on this version (but some on others) shows "No recorded weights on this version" instead of a graph.
- Flipping the switch closes any open tooltip.
- The choice is not remembered: it resets to on whenever the session detail screen is opened.

## Capabilities

### New Capabilities

### Modified Capabilities
- `progress-and-navigation`: the "Graphs view" requirement gains the include-other-versions switch and the version-only mode.

## Impact

- `src/components/graphs-view.tsx`: switch state, filtering points to the own version, empty message, clearing the selection on change.
- `src/components/progress-graph.tsx`: no change expected (it already draws whatever points it gets).
- No service or database change: `getExerciseHistory` already tags each point's plan version.
- Specs: `openspec/specs/progress-and-navigation/spec.md`, and R-SESS-3 in `guidelines/SPEC-LLM.md` plus the matching text in `guidelines/SPEC.md`.
- No new dependencies (`Switch` from `react-native`).
