# Design

## Context

Layering today: `db/` → `services/` → `hooks/` + `components/` → `app/` (routes), with `utils/` as pure helpers. See proposal.md for motivation. Audit findings (by size and mixed concerns):

| File | Problem |
|---|---|
| `services/tracking.ts` (569) | Three concerns in one file; the "sets of an exercise across a plan's chain" join + `IN (placeholders)` + `ended_at IS NOT NULL` is copy-pasted in 5 queries; `getTrackingState` builds nested view models inline. |
| `components/progress-graph.tsx` (475) | `ProgressGraph` ~260 lines: axis/scale maths, tooltip placement, date-label placement, path building and JSX in one body. |
| `components/plan-form.tsx` (394) | Pure slot maths + a ref/state/timer drag state machine + form state + save mapping in one component. |
| `components/exercise-row.tsx` (363) | Owns the `DraftExercise` type used by the form, the screens and `PlanForm`; gesture config inline. |
| `hooks/use-tracking-session.ts` (358) | `handleWeightChange` and `finishExpired` hold non-trivial pure logic inside callbacks. |
| `components/graphs-view.tsx` / `replay-view.tsx` | View files contain aggregation, window computation and draft parse/diff, i.e. domain logic that service-layer spec says views must not hold. |
| `utils/tracking-timers.ts` | Imports `sliderRange` from `services/tracking` (utils → services). |

Files judged fine and left alone unless a cheap win appears: `services/workout.ts`, `services/chain.ts`, `db/*`, `dialog.tsx`, small components, route files.

## Goals / Non-Goals

**Goals:**
- Each file one concern; no function over ~60 lines or with more than ~3 levels of nesting where an extraction is natural.
- Dependencies point downward only (`utils` imports no service/component; components import no other component's internals other than its public props/types).
- Zero behaviour change, including SQL results, ordering, error messages, gesture timings, and rendered output.

**Non-Goals:**
- No new features, no spec/requirement changes, no schema changes, no style/theme changes.
- No rewrite of working algorithms; extraction is move-and-name, simplification only where it is provably equivalent.
- No change to test assertions or ids.

## Decisions

1. **Services stay behind one public module path.** Turn `services/tracking.ts` into a folder-free split: `tracking.ts` keeps session lifecycle + recording + tracking state + progress reads and re-exports nothing new, while chain-scoped history queries move to `services/history.ts`. Callers and tests keep importing from `@/services/tracking` (it re-exports the history functions), so no consumer changes. Alternative: split into three public modules — rejected, it changes every import and the test mocks for no gain.
2. **One SQL fragment helper for chain history.** `history.ts` defines a private `chainSetsFrom(chainIds)` returning the shared `FROM … JOIN … WHERE s.workout_id IN (…) AND we.exercise_id = ? AND s.ended_at IS NOT NULL` text and its params; each query appends its own select/order. Alternative: a SQL view — rejected, schema change.
3. **Pure geometry leaves the graph component.** New `utils/graph-layout.ts` holds `placeTooltips`, `seriesPaths`, `overlaps`, and two builders (`tooltipLayout`, `dateLabelLayout`) that take plain numbers. `ProgressGraph` becomes: compute scales → call builders → render `<GraphAxes>`, `<GraphSeries>`, `<GraphTooltips>` (file-local subcomponents) → gesture layer in a `usePlotDrag` hook. `placeTooltips` stays re-exported from `progress-graph.tsx` only if a test imports it from there; otherwise tests are repointed.
4. **Reorder drag becomes a hook.** `hooks/use-reorder-drag.ts` owns refs, dwell timer, slots, settle offset and returns the props rows need; pure maths (`slotTops`, `listHeight`, `measuredHeights`, `reorderOffsets`, nearest-slot search) moves to `utils/reorder.ts`. `PlanForm` keeps title/exercises state, add/delete/save. `DraftExercise` and `blankExercise` move to `utils/plan-draft.ts` along with the draft → `PlanInput` mapping.
5. **View-owned domain logic moves next to its data.** `aggregateHistory` → `utils/graph-points.ts`; `graphWindow` (it calls a service) moves into a hook `hooks/use-exercise-graphs.ts` (`useExerciseGraphs(replay, budget, startedAt)`, returning per-exercise `hasHistory` and aggregated points); `entryMessage` goes to `utils/graph-points.ts`. `toDraft`/`diff` → `utils/replay-draft.ts`. The session screen's `save` loop (changes → service calls) moves to a `applyReplayChanges(sessionId, changes)` function in `services/tracking.ts`, which fits "screens only call one service method".
6. **Tracking hook slimming.** Pure parts go to `utils/tracking-timers.ts` (renamed concerns kept in that file): `weightChange(data, e, i, weight)` returning `{ next, writes }` and `expireTimers(timers, at, silent)` returning `{ next, expired }`. `sliderRange` moves to `utils/slider.ts` and `services/tracking.ts` imports it from there (re-exported for compatibility), removing the utils → services edge.
7. **Move, don't rewrite.** Each extraction is done in its own step with the full suite run between steps; any step that changes a test's outcome is reverted and reconsidered.

## Implementation notes

Where the code ended up differing from the decisions above; no behaviour differs.

- Decision 2: `lastFeedbackIn` reads `SessionExercise` without joining `SessionSet`, and joining it would hide feedback on an exercise with no sets. So there are two fragments over one shared `chainScope`: `chainSetsFrom` and `chainExercisesFrom`.
- Decision 3: `usePlotDrag` is in `hooks/use-plot-drag.ts`. Besides the three named subcomponents the graph has `GraphLegend` and `GraphDates`: the date labels draw above the series and the axes below, so they cannot share one. `GraphPoint` moved to `utils/graph-points.ts`, so `utils` imports no component.
- Decision 5: `ReplayChanges` moved to `services/types.ts`, as it is now a service input. `GraphsView` also gained a file-local `GraphControls`.
- Goals: `utils` still has `import type` from `@/services/types`, which decision 5 needs. There is no runtime `utils` → `services` import.

## Risks / Trade-offs

- [Behaviour drift in gesture/animation code (worklets cannot be tested headlessly)] → keep worklet bodies verbatim in `ExerciseRow`; only the JS-thread state machine in `PlanForm` moves, and its existing tests (`plan-form.test.tsx`) cover slot maths and reorder commit.
- [Re-exports hide dependency direction] → limit to the two compatibility re-exports named above and note them in code comments.
- [Test imports break] → update import paths only; run `npm test`, `npm run lint`, `npx tsc --noEmit` after every step.
- [Refactor churn on a dirty working tree (many uncommitted files)] → commit or stash the in-progress work first, then refactor on a clean base so the diff is reviewable.
- [Doc drift] → final group greps `guidelines/`, `openspec/specs/**` and the test catalogue for moved symbols/paths.
