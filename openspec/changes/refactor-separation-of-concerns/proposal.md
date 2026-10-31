# Proposal

## Why

Several files have grown to mix concerns or carry functions that are hard to maintain: `services/tracking.ts` (569 lines) holds the session lifecycle, chain-scoped history and progress reads, with the same chain-history join repeated four times; `progress-graph.tsx` has a ~260-line component that interleaves tooltip/date geometry with SVG rendering; `plan-form.tsx` embeds the whole drag-reorder state machine; `graphs-view.tsx` and `replay-view.tsx` contain data aggregation, window computation and draft diffing that are not view logic; and `utils/tracking-timers.ts` imports from a service (a layering inversion). Cleaning this up now, with a green test suite as the safety net, keeps later features cheap.

## What Changes

- Split `services/tracking.ts` by concern (session lifecycle, history/seeding, progress reads) and factor the repeated chain-history query fragment into one helper. Public API of the service stays importable from `@/services/tracking`.
- Extract pure geometry from `ProgressGraph` (tooltip/date-label layout, series paths, point positions) into a util; the component keeps rendering and gesture wiring only, split into small subcomponents.
- Extract the drag-reorder state machine from `PlanForm` into a hook (`use-reorder-drag`) with pure slot math moved to a util; `DraftExercise` moves out of the `ExerciseRow` component file.
- Move `aggregateHistory` and `graphWindow` out of `graphs-view.tsx`; move `toDraft`/`diff` out of `replay-view.tsx`.
- Break up `useTrackingSession` (weight-change cascade as a pure function; timer expiry as a pure function) and move `sliderRange` from the service into `utils` so `utils` no longer imports services.
- Small cleanups found along the way (duplicated `closeCurrent`/queue handling in `dialog.tsx` only if clearly simpler; `save` mapping in the session screen).
- Check consistency with `SPEC-LLM-v2.md`, `openspec/specs/**`, `guidelines/db_schema` and the test catalogue, and update only references to moved code; run lint, typecheck and the whole test suite.

No behaviour, mechanism, schema or UI changes. **No BREAKING changes.**

## Capabilities

### New Capabilities
None.

### Modified Capabilities
None. This is a pure refactor: no requirement changes, so the change sets `skip_specs: true`.

## Impact

- Code: `src/services/tracking.ts` (+ new sibling modules), `src/services/chain.ts`, `src/components/{progress-graph,plan-form,exercise-row,graphs-view,replay-view}.tsx`, `src/hooks/use-tracking-session.ts`, `src/utils/*` (new and moved helpers), `src/app/progress/session/[sessionId].tsx`.
- Tests: imports in `__tests__/` and `test/` are updated to the new module paths; test ids, titles and assertions do not change. The test catalogue is updated only where it names moved files.
- Docs: file-path references in the add-test-suite artifacts / `guidelines/known bugs` fixed if they name moved symbols.
- Dependencies, DB schema, routes: none.
