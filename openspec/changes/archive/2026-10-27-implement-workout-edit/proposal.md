# Proposal

## Why

The plan edit screen (`workouts/edit/[programId]`) is still a placeholder: the home screen's card context menu already offers "Edit" and pushes the route, but it lands on a stub. The service layer is complete (`getPlanDetail`, `modifyPlan` with modify-as-clone), and the create screen already contains the whole editable, drag-reorderable exercise form. Edit is the same form with a different Save.

## What Changes

- Extract the create screen's form (title field, exercise list, add/remove, drag-to-reorder, bottom save button) into a shared `PlanForm` component in `src/components/`, parameterized by initial values, save-button label, and an `onSubmit(PlanInput)` callback. `workouts/create` becomes a thin wrapper that keeps today's behavior (`createPlan`, then `router.back()`).
- Replace the placeholder `src/app/workouts/edit/[programId].tsx` with a working edit screen: it loads the plan with `getPlanDetail`, prefills `PlanForm`, and on Save calls `modifyPlan` and returns to the previous screen.
- Surface errors with `Alert.alert`, matching create: service validation errors, and `modifyPlan` rejecting a plan that is not the active tail. A missing or archived plan shows a not-editable message instead of the form.
- Set the app bar title to "Edit plan".
- No changes to the service layer, DB layer, schema, or dependencies.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `progress-and-navigation`: the "Plan edit screen" requirement (defined in the in-flight `specify-gymtracker` delta) is implemented as a working screen — prefilled form, drag-to-reorder, save via modify-as-clone, title-only save in place.
- `app-foundation`: "App boots and navigates" is modified so `workouts/edit/[programId]` joins the home and create screens as a working screen rather than a stub.

## Impact

- Affected code: `src/app/workouts/create.tsx` (logic moved into the shared component, behavior unchanged), new `src/components/plan-form.tsx`, `src/app/workouts/edit/[programId].tsx` (placeholder replaced), `src/app/_layout.tsx` (title option). `src/components/exercise-row.tsx` is reused as is.
- Overlap: `implement-workout-creation` is in progress (13/15 tasks) and `create.tsx` / `exercise-row.tsx` have uncommitted edits; this change builds on that working tree and must not revert it.
- Dependencies: none added.
