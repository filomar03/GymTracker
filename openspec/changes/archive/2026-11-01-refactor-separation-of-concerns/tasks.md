# Tasks

Every group ends with `npm run lint`, `npx tsc --noEmit` and `npm test` green; test ids, titles and assertions stay unchanged (only import paths may change).

## 1. Baseline

- [x] 1.1 Commit or stash the in-progress working tree so the refactor starts from a clean base; verify `git status` is clean.
- [x] 1.2 Run lint, typecheck and `npm test` before touching code; record the result (all green, or the pre-existing failures) so later failures can be attributed.
  - Baseline at `da6bda2`: `npm run lint` clean, `npx tsc --noEmit` clean, `npm test` 59 suites / 1061 tests passing (no pre-existing failures).

## 2. Services: split tracking, dedupe chain history

- [x] 2.1 Create `src/services/history.ts` with a private chain-history query fragment helper, and move `lastWeightsBySet`, `lastFeedbackIn`, `getExerciseHistory`, `hasExerciseHistory`, `getLatestExerciseSessionStart`, `lastWeightForSet`, `lastFeedbackForExercise` into it using the helper; verify each query returns identical rows (existing service/history tests pass).
- [x] 2.2 Move `sliderRange` to `src/utils/slider.ts`; make `utils/tracking-timers.ts` import it from there (no `utils` → `services` import left); verify with `grep -rn "@/services" src/utils` returning nothing.
  - The literal grep still finds `import type` from `@/services/types` (type-only, erased at build; design decision 5 needs these types in `utils`). Checked as "no runtime import": `grep -rn "@/services" src/utils | grep -v "import type"` returns nothing.
- [x] 2.3 Keep `@/services/tracking` re-exporting the moved public functions; split `getTrackingState` into small helpers (`buildTrackingSet`, `buildTrackingExercise`); add `applyReplayChanges` and use it from the session screen; verify service and screen tests pass.
- [x] 2.4 Check no function in `services/` exceeds ~60 lines (`awk`/review) and update code comments that name the old file.

## 3. Graph components

- [x] 3.1 Create `src/utils/graph-layout.ts` with `placeTooltips`, `seriesPaths`, `overlaps`, `tooltipLayout`, `dateLabelLayout`; verify `progress-graph.test.tsx` and `helpers.test.ts` pass with repointed imports.
- [x] 3.2 Rewrite `ProgressGraph` as scale computation + small subcomponents (axes, series, tooltips) and a `usePlotDrag` hook; verify rendered output is unchanged via the existing graph tests (`test/graph.tsx` helpers).
- [x] 3.3 Create `src/utils/graph-points.ts` (`aggregateHistory`, `entryMessage`) and `src/hooks/use-exercise-graphs.ts` (`graphWindow`, history queries); slim `GraphsView` to state + render; verify `graphs-view.test.tsx` passes.

## 4. Plan form and replay

- [x] 4.1 Create `src/utils/plan-draft.ts` (`DraftExercise`, `blankExercise`, draft → `PlanInput`) and `src/utils/reorder.ts` (`slotTops`, `listHeight`, `measuredHeights`, `reorderOffsets`, nearest-slot); update `ExerciseRow`, `PlanForm`, screens' imports; verify `plan-form.test.tsx` passes.
- [x] 4.2 Create `src/hooks/use-reorder-drag.ts` holding the refs, dwell timer, slots and settle offset; `PlanForm` keeps title/exercise state and add/delete/save; worklet bodies in `ExerciseRow` stay verbatim; verify plan-form tests and a manual drag on the emulator (see memory `gymtest-emulator-headless`) behave as before.
- [x] 4.3 Create `src/utils/replay-draft.ts` (`toDraft`, `diff`); `ReplayView` imports it; verify `replay-view.test.tsx` passes.

## 5. Tracking hook

- [x] 5.1 Add pure `weightChange` and `expireTimers` to `utils/tracking-timers.ts` with unit tests in `__tests__/utils/tracking-timers.test.ts` (new ids in the test catalogue); use them in `useTrackingSession`; verify the tracking screen tests and the new unit tests pass.
- [x] 5.2 Review `useTrackingSession` for remaining ref/state duplication; only simplify where provably equivalent; verify suite green.

## 6. Final review and docs consistency

- [x] 6.1 Re-scan `src/` for files > 300 lines and functions > 60 lines; list what remains and why it is acceptable.
  - Files > 300 lines: `progress-graph.tsx` (425: one component and its file-local subcomponents, per design decision 3), `services/tracking.ts` (437: one service, was 569), `services/workout.ts` (353: judged fine in the design), `exercise-row.tsx` (352: worklets stay verbatim), `use-tracking-session.ts` (331: one screen's handlers).
  - Functions > 60 lines, kept: `ExerciseRow` (183, worklet bodies must stay verbatim), `useTrackingSession` (270, flat `useCallback` handlers sharing refs; splitting them would mean passing those refs around, with no provably equivalent gain), `useReorderDrag` (171, one state machine, about a third of it comments), `ReplayView` (113) and `PlanForm` (88) (mostly JSX; their logic has moved out).
  - Functions > 60 lines, out of scope and untouched: `RestTimer` (116), `TrackingSetRow` (116), `DialogHost` (75), `TrackingExercise` (78), `SwipePager` (66), and the route screens `DayScreen` (85), `WorkoutsHome` (83), `ViewScreen` (75), `TrackingScreen` (70), `SessionScreen` (67). All are mostly JSX. `GraphsView` is 62.
- [x] 6.2 Grep `guidelines/`, `openspec/specs/**`, `openspec/changes/add-test-suite/**` and `guidelines/known bugs` for moved files/symbols (`placeTooltips`, `slotTops`, `aggregateHistory`, `toDraft`, `sliderRange`, `tracking-timers`, `progress-graph`, `plan-form`, `graphs-view`, `replay-view`) and fix stale paths; confirm `SPEC-LLM-v2.md` and `db_schema` need no change (behaviour and schema untouched).
  - Fixed: `guidelines/known bugs` (KB-2, KB-5, SG-13, and the replay-save entry), the catalogue register rows of KB-2 and KB-5, notes in `add-test-suite` design D11 and proposal. KB-7 still names `plan-form.tsx` correctly (`handleSave` stayed). No hits in `SPEC-LLM-v2.md`, `openspec/specs/**` or `db_schema`.
- [x] 6.3 Run `npm run lint`, `npx tsc --noEmit`, `npm test` and `npm run test:coverage` (thresholds on `src/db`, `src/services`, `src/utils` still met); report any failure with output.
