# Design

## Context

`GraphsView` (`src/components/graphs-view.tsx`) builds one `GraphPoint[]` per exercise from `getExerciseHistory(replay.planId, …)`, which returns the whole chain; `aggregateHistory` already sets `own` on each point (plan version equals the session's). `ProgressGraph` derives its axis, date labels and solid/dotted segments from the points it receives, and `GraphsView` holds the single tooltip selection as `{ graph, point, series }`. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- One switch for all graphs, on by default, not persisted.
- Version-only mode reuses the existing graph unchanged.

**Non-Goals:**
- Persisting the choice, or a per-graph switch.
- Choosing an arbitrary subset of versions (e.g. this version and its parent only).
- Any change to the service layer or `ProgressGraph`.

## Decisions

- **Filter in `GraphsView`, not in the service.** The chain history is already loaded and tagged with `own`; filtering `points.filter((p) => p.own)` is cheap and keeps the service API (R-SES-HISTORY) unchanged. Alternative: a `getExerciseHistory(planId, exerciseId, { versionOnly })` option — rejected as a second query path for data already in memory. The memoised chain points stay as they are; the filtered list is derived from them per render (or a second `useMemo` keyed on the switch).
- **`currentIndex` is computed on the shown points.** It is already a `findIndex` over the graph's points, so computing it after filtering keeps the bigger dots on the right session in both modes.
- **Axis and dates follow automatically.** `ProgressGraph` takes `yMax` and the first/last labels from its `points`, so the version-only graph rescales with no change there.
- **Empty states.** An empty chain list keeps "No recorded weights yet"; a non-empty chain list that filters to nothing shows "No recorded weights on this version", so the user can tell the two apart.
- **Switch UI.** `Switch` from `react-native` with a `ThemedText` label "Include other versions" in a row above the `ScrollView` (fixed, not scrolling with the cards), using the app `Accent` as `trackColor.true`. It sits outside the dismiss `Pressable`, so its own tap is not treated as a tap-elsewhere; changing it calls `setSelected(null)` explicitly because point indices change between modes. Alternative: a two-segment control ("Whole chain" / "This version") — rejected as more custom UI for a binary choice.
- **State lives in `GraphsView`** (`useState(true)`). The view is mounted with the session screen and unmounted when it closes, which gives the "reset on open" rule for free.

## Risks / Trade-offs

- [The switch does nothing visible when every session of the chain is on this version] → Acceptable; it stays shown for a stable layout rather than appearing only sometimes.
- [Stale selection index after toggling would open a tooltip on the wrong dot] → The selection is cleared on every change of the switch.
