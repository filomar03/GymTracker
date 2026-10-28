# Tasks

## 1. Extract the shared form

- [x] 1.1 Create `src/components/plan-form.tsx` by moving the form body (title input, exercise list, add/remove, drag-to-reorder machinery, zero-exercise guard, draft → `PlanInput` mapping, bottom save button, `Alert.alert` on thrown errors) out of `src/app/workouts/create.tsx`, with props `initialTitle?`, `initialExercises?`, `saveLabel`, `onSubmit(input: PlanInput)`. Code is moved, not rewritten. Verify: `npx tsc --noEmit` passes and the file has no service imports.
- [x] 1.2 Reduce `src/app/workouts/create.tsx` to a wrapper rendering `PlanForm` with `saveLabel="Save plan"` and `onSubmit` = `createPlan` + `router.back()`. Verify: `npx tsc --noEmit` and `npx expo lint` pass; on a dev build create behaves as before (one blank row, add/remove, drag-reorder with hole and dwell, valid save appears on home, blank title / sets "0" / empty list alert and create nothing).

## 2. Edit screen

- [x] 2.1 Rewrite `src/app/workouts/edit/[programId].tsx`: read `programId`, load `getPlanDetail`, map `ExerciseBlock` → `DraftExercise` (numbers to strings, absent tips to `""`), render `PlanForm` with `saveLabel="Save changes"` and `onSubmit` = `modifyPlan(id, input)` + `router.back()`; when the plan is missing show a "This plan can't be edited" message instead of the form. Verify: on a dev build, Edit from a home card's context menu opens the form prefilled with the title and exercises in stored order.
- [x] 2.2 Set `options={{ title: "Edit plan" }}` on `Stack.Screen name="workouts/edit/[programId]"` in `src/app/_layout.tsx`. Verify: the edit app bar shows the back arrow and "Edit plan".

## 3. Integration checks

- [x] 3.1 Run `npx tsc --noEmit` and `npx expo lint`. Verify: both pass with no errors.
- [x] 3.2 Manual pass on a dev build: (a) change only the title and save — home shows the new title, same plan, no clone; (b) change an exercise value, add an exercise, and drag-reorder, save — home shows the clone with the edited list and the original is hidden; (c) clear the title and save — alert, nothing changes; (d) go back without saving — nothing changes; (e) dark mode renders; (f) create still works.
