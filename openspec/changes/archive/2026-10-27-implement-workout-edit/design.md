# Design

## Context

See proposal.md. Relevant current state:

- `src/app/workouts/create.tsx` (~370 lines) owns all form state and the drag-reorder machinery (measured heights, pending/committed slots, dwell timer, settle offset) and composes `ExerciseRow`. Only `handleSave` is create-specific (`createPlan` + `router.back()`).
- `WorkoutService` already provides `getPlanDetail(planId): PlanDetail | null` (exercises as `ExerciseBlock`s in position order) and `modifyPlan(planId, PlanInput): number` (validates, throws unless the plan is the active tail, clones on list change, updates in place on title-only change, returns the active plan id).
- The route is `workouts/edit/[programId]`; the home screen pushes `/workouts/edit/${plan.id}`. The param is named `programId` per the screen map but holds a plan id.

## Goals / Non-Goals

**Goals:**
- Edit reuses the create form verbatim; the only behavioral difference is the Save action.
- No duplicated drag logic.

**Non-Goals:**
- No service/DB/schema changes; no new dependencies.
- No view screen, reactivate, or unsaved-changes prompt.
- No redesign of the drag model or `ExerciseRow`.

## Decisions

### 1. Extract `PlanForm` instead of copying or branching `create.tsx`
- **Choice:** Move the form body of `create.tsx` into `src/components/plan-form.tsx` with props `{ initialTitle?, initialExercises?, saveLabel, onSubmit: (input: PlanInput) => void }`. It owns title/exercise/drag state, the zero-exercise guard, mapping drafts to `PlanInput`, and the `try/catch` that shows `Alert.alert` for any `Error` thrown by `onSubmit`. Both screens pass a one-line `onSubmit`.
- **Why:** The request is "same as create, only Save differs"; a prop-driven component makes that literally true and keeps one copy of the fragile drag code. Alternatives: copy `create.tsx` (rejected — two diverging drag implementations); one screen with a mode flag (rejected — conflates two routes and their data loading).
- Error alert title is a prop-free constant ("Could not save plan"); fine for both screens.

### 2. Edit screen loads, maps, and renders
- **Choice:** `edit/[programId].tsx` reads `programId`, calls `getPlanDetail(Number(programId))` once (`useMemo`/`useState` initializer), maps `ExerciseBlock` → `DraftExercise` (numbers to strings, missing tips to `""`), and renders `PlanForm` with `saveLabel="Save changes"`. Its `onSubmit` calls `modifyPlan(id, input)` then `router.back()`.
- **Not editable:** if `getPlanDetail` returns null, show a `ThemedText` message ("This plan can't be edited"). The service exposes no "is active tail" query on `PlanDetail`, so the screen renders the form for any existing plan and relies on `modifyPlan` throwing for archived/non-tail plans, surfaced via the form's alert. The edit entry point (home context menu) only lists active plans, so this path is a defensive edge case.
- **Why:** Keeps the screen thin with no domain logic, per the service/view layering contract.

### 3. Post-save navigation
- **Choice:** `router.back()`. Edit is only reachable from the home context menu today, and home refetches on focus, so it shows the clone or renamed plan. `modifyPlan`'s returned id is unused.
- **Why:** Matches create; no plumbing. If the view screen later links to edit, it must handle a clone replacing the id — out of scope here.

### 4. Initial-state only
- **Choice:** `PlanForm` reads its `initial*` props once (state initializers); the edit screen mounts it only after loading synchronously, so there is no async prefill race.
- **Why:** The DB layer is synchronous (expo-sqlite sync API used by the services), so no loading state is needed.

## Risks / Trade-offs

- [Refactor regresses create/drag] → Move code without changing it; verify create manually (add, drag, save, validation alerts) before and after.
- [Uncommitted work in `create.tsx`/`exercise-row.tsx` from `implement-workout-creation`] → Refactor from the current working tree; do not revert it, and keep `ExerciseRow`'s props unchanged.
- [Archived plan reaches edit via deep link] → `modifyPlan` throws; user sees an alert. Acceptable until a dedicated "is editable" service accessor exists.
- [Row `key={index}` in the list] → Existing behavior in create; prefilled rows behave identically, no change here.

## Migration Plan

1. Create `plan-form.tsx` by moving create's form code; reduce `create.tsx` to a wrapper.
2. Implement the edit screen and the layout title.
3. Verify with `npx tsc --noEmit`, `npx expo lint`, and a manual pass. Rollback: revert the four files; no data or schema changes.
