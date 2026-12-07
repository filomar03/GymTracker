# Proposal

## Why

The Graphs switch compares plan versions, but any edit to any exercise creates a new version, so an unchanged exercise loses its history with the switch off. What makes two sessions comparable is the exercise's own settings.

## What Changes

- **BREAKING**: the "Include other versions" switch is replaced by an **"Exercise match"** choice, **Strict** or **Flexible**, in the same segmented look as Period.
- **Strict** (default each time): every version of the plan chain, but only what was recorded with the **same sets, reps, RIR target and rest** as the opened session.
- **Flexible**: every session of the same exercise in the chain, whatever its settings.
- Lines are **solid between sessions with matching settings** and dotted otherwise, so Strict is all solid. The plan version no longer matters.
- Each card gets a **settings line** under the exercise name: the opened session's settings, or a selected session's with the differing values highlighted.
- History still does not cross plan chains.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `progress-and-navigation`: match modes and settings line added; the graph requirements that named the switch or the plan version are updated.
- `service-layer`: history points and session replay carry the exercise's settings.
- `app-theming`: the toggle goes; the new choice uses the segmented control.
- `automated-testing`: the cut test refers to the match instead of the switch.

## Impact

- `src/services/` (history, replay, types), `src/utils/graph-points.ts`, `graph-layout.ts`, `src/hooks/use-exercise-graphs.ts`.
- `src/components/graphs-view.tsx`, `progress-graph.tsx`, `segmented.tsx`, `choice-chips.tsx`, `exercise-block.tsx` (shared wording); `toggle.tsx` and its theme sizes removed.
- Tests, test catalogue, `guidelines/SPEC-LLM-v2.md`. No database change.
- Independent of the four transition changes; `defer-graphs-tab-build` touches only when the view is built.
