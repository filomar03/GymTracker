# Tasks

Every group ends with `npm run lint`, `npx tsc --noEmit` and `npm test` green; test ids, titles and assertions stay unchanged (only import paths may change).

## 1. Baseline

- [ ] 1.1 Commit or stash the in-progress working tree so the refactor starts from a clean base; verify `git status` is clean.
- [ ] 1.2 Run lint, typecheck and `npm test` before touching code; record the result (all green, or the pre-existing failures) so later failures can be attributed.

## 2. Services: split tracking, dedupe chain history

- [ ] 2.1 Create `src/services/history.ts` with a private chain-history query fragment helper, and move `lastWeightsBySet`, `lastFeedbackIn`, `getExerciseHistory`, `hasExerciseHistory`, `getLatestExerciseSessionStart`, `lastWeightForSet`, `lastFeedbackForExercise` into it using the helper; verify each query returns identical rows (existing service/history tests pass).
- [ ] 2.2 Move `sliderRange` to `src/utils/slider.ts`; make `utils/tracking-timers.ts` import it from there (no `utils` → `services` import left); verify with `grep -rn "@/services" src/utils` returning nothing.
- [ ] 2.3 Keep `@/services/tracking` re-exporting the moved public functions; split `getTrackingState` into small helpers (`buildTrackingSet`, `buildTrackingExercise`); add `applyReplayChanges` and use it from the session screen; verify service and screen tests pass.
- [ ] 2.4 Check no function in `services/` exceeds ~60 lines (`awk`/review) and update code comments that name the old file.

## 3. Graph components

- [ ] 3.1 Create `src/utils/graph-layout.ts` with `placeTooltips`, `seriesPaths`, `overlaps`, `tooltipLayout`, `dateLabelLayout`; verify `progress-graph.test.tsx` and `helpers.test.ts` pass with repointed imports.
- [ ] 3.2 Rewrite `ProgressGraph` as scale computation + small subcomponents (axes, series, tooltips) and a `usePlotDrag` hook; verify rendered output is unchanged via the existing graph tests (`test/graph.tsx` helpers).
- [ ] 3.3 Create `src/utils/graph-points.ts` (`aggregateHistory`, `entryMessage`) and `src/hooks/use-exercise-graphs.ts` (`graphWindow`, history queries); slim `GraphsView` to state + render; verify `graphs-view.test.tsx` passes.

## 4. Plan form and replay

- [ ] 4.1 Create `src/utils/plan-draft.ts` (`DraftExercise`, `blankExercise`, draft → `PlanInput`) and `src/utils/reorder.ts` (`slotTops`, `listHeight`, `measuredHeights`, `reorderOffsets`, nearest-slot); update `ExerciseRow`, `PlanForm`, screens' imports; verify `plan-form.test.tsx` passes.
- [ ] 4.2 Create `src/hooks/use-reorder-drag.ts` holding the refs, dwell timer, slots and settle offset; `PlanForm` keeps title/exercise state and add/delete/save; worklet bodies in `ExerciseRow` stay verbatim; verify plan-form tests and a manual drag on the emulator (see memory `gymtest-emulator-headless`) behave as before.
- [ ] 4.3 Create `src/utils/replay-draft.ts` (`toDraft`, `diff`); `ReplayView` imports it; verify `replay-view.test.tsx` passes.

## 5. Tracking hook

- [ ] 5.1 Add pure `weightChange` and `expireTimers` to `utils/tracking-timers.ts` with unit tests in `__tests__/utils/tracking-timers.test.ts` (new ids in the test catalogue); use them in `useTrackingSession`; verify the tracking screen tests and the new unit tests pass.
- [ ] 5.2 Review `useTrackingSession` for remaining ref/state duplication; only simplify where provably equivalent; verify suite green.

## 6. Final review and docs consistency

- [ ] 6.1 Re-scan `src/` for files > 300 lines and functions > 60 lines; list what remains and why it is acceptable.
- [ ] 6.2 Grep `guidelines/`, `openspec/specs/**`, `openspec/changes/add-test-suite/**` and `guidelines/known bugs` for moved files/symbols (`placeTooltips`, `slotTops`, `aggregateHistory`, `toDraft`, `sliderRange`, `tracking-timers`, `progress-graph`, `plan-form`, `graphs-view`, `replay-view`) and fix stale paths; confirm `SPEC-LLM-v2.md` and `db_schema` need no change (behaviour and schema untouched).
- [ ] 6.3 Run `npm run lint`, `npx tsc --noEmit`, `npm test` and `npm run test:coverage` (thresholds on `src/db`, `src/services`, `src/utils` still met); report any failure with output.
