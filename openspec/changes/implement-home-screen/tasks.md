# Tasks

## 1. Plan card component

- [x] 1.1 Add `src/components/plan-card.tsx`: a presentational card rendering the plan title and, when `estimatedDurationSeconds` is present, the duration formatted as whole minutes (e.g. "≈ 12 min"), accepting `onTap` and `onLongPress` callbacks; styled with `ThemedView`/`ThemedText` and `Colors` from `src/constants/theme.ts`. Verify: `npx tsc --noEmit` and `npx expo lint` pass with the component in place.

## 2. Home screen

- [x] 2.1 Replace the placeholder in `src/app/(tabs)/workouts/index.tsx` with the home screen: `PlanCard[]` state from `getActivePlans()`, refetched on focus via `useFocusEffect`, service errors surfaced with `Alert.alert`. Verify: on a dev build, launch shows the active plan cards in MRU order and returning from another screen shows a refreshed list (e.g. a completed session reorders the cards).
- [x] 2.2 Revise the app bar and empty state: set the workouts tab options in `src/app/(tabs)/_layout.tsx` to `title: "Workout plans"` with a `headerRight` "+" button navigating to `/workouts/create`; remove the in-screen header row from `index.tsx` so no visible screen text repeats the word "workout"; show a vertically centered empty state ("No plans yet." + "Create your first plan" button) when the list is empty. Verify: the app bar shows "Workout plans" and its "+" opens the create screen; with no plans in the database the centered empty state is shown, tapping its create button opens the create screen, and a saved new plan appears as a card after returning.
- [x] 2.3 Wire card tap: when `sessionInProgress()` is null, call `startSession(planId)` and `router.push` to `/workouts/tracking/${planId}`; when a session is in progress, show the resume/complete/discard popup and start no new session. Verify: tapping a card with no in-progress session starts a session and pushes the tracking route; tapping with an in-progress session shows the popup and no second session is created.
- [x] 2.4 Wire the popup actions: Resume → `router.push` to `/workouts/tracking/${inProgress.planId}`; Complete → `completeSession(inProgress.id)`; Discard → confirmation, then `deleteSession(inProgress.id)`; refetch the list after Complete/Discard. Verify: Resume opens the in-progress plan's tracking screen, Complete sets `ended_at` on the session, and Discard removes the session and its recorded rows so no in-progress session remains.
- [x] 2.5 Show the in-progress popup on mount (app startup): on first mount, check `sessionInProgress()` and present the popup when non-null. Verify: relaunching the app with a session still in progress presents the popup.
- [x] 2.6 Wire long-press via `Pressable` (`onLongPress`) to a View/Edit/Delete `Alert.alert`: View → `/workouts/view/${plan.id}`, Edit → `/workouts/edit/${plan.id}`, Delete → confirmation `Alert.alert` then `deletePlan(plan.id)` and a list refetch. Verify: holding a card shows the menu, View/Edit push the corresponding screens, and confirming Delete removes the plan so its card no longer appears on the home screen.

## 3. Integration verification

- [x] 3.1 Run `npx tsc --noEmit` and `npx expo lint` and confirm both pass.
- [ ] 3.2 Manual pass on a dev build covering the delta scenarios: startup popup with an in-progress session; card tap starts tracking; resume, complete, and discard each work; long-press View/Edit/Delete; creating a plan makes its card appear; deleting the last plan shows the vertically centered empty state; the app bar shows the title "Workout plans" and the "+" create action. Verify: every flow above behaves as specified in `specs/app-foundation/spec.md`.
