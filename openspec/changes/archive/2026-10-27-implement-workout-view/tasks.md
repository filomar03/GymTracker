# Tasks

## 1. Exercise block component

- [x] 1.1 Add `src/components/exercise-block.tsx`: a presentational, props-only card taking an `ExerciseBlock` and showing name, tips (only when present, `textSecondary`), and "`sets` × `reps` · rest `restSecs` s", styled like `PlanCard` (`ThemedView type="backgroundElement"`, rounded 12, `Spacing`). Verify: no service imports besides types; `npx tsc --noEmit` passes.

## 2. View screen

- [x] 2.1 Rewrite `src/app/workouts/view/[programId].tsx`: read `programId`, load `getPlanDetail` in a `useFocusEffect` refresh, render a `ScrollView` with the title (`ThemedText type="title"`), the parent link under it when `parent` exists (pushes `/workouts/view/${parent.id}`), and one `ExerciseBlock` per exercise in order; show "Plan not found" when the plan is null. Verify: on a dev build, View from a home card's context menu shows the title and exercises in order; a root plan shows no parent link; a plan edited into a clone shows a link that opens the archived original.
- [x] 2.2 Add `archived: boolean` to `PlanDetail` (set in `getPlanDetail`) and the reactivate control: when the viewed plan is `archived`, a filled "Reactivate" button that confirms via `Alert.alert` (Cancel / Reactivate), then calls `reactivatePlan(plan.id)` and `router.back()`; errors shown with `Alert.alert("Could not reactivate plan", message)`. Verify: on a dev build, opening an archived version through a parent link shows the button and reactivating it returns to the previous view, and home shows the reactivated copy; cancelling changes nothing; an active plan (even with an archived parent) shows no button.
- [x] 2.3 Set `options={{ title: "Plan" }}` on `Stack.Screen name="workouts/view/[programId]"` in `src/app/_layout.tsx`. Verify: the app bar shows the back arrow and "Plan".

## 3. Integration checks

- [x] 3.1 Run `npx tsc --noEmit` and `npx expo lint`. Verify: both pass with no errors.
- [x] 3.2 Manual pass on a dev build: walk a chain of two edits via parent links and back; walk to the archived root and reactivate it there, go back and confirm the earlier view refreshed; confirm dark mode renders and long tips wrap.
