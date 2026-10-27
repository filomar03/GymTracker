# Proposal

## Why

The service layer is fully implemented (`implement-service-layer`, 20/20 tasks complete): `WorkoutService` and `TrackingService` expose screen-ready view models for every domain rule, including `getActivePlans()` (MRU order with estimated duration) and the whole session lifecycle. But the home screen — the app's landing route (`(tabs)/workouts/index`) — is still a `PlaceholderScreen`, so users cannot see their plans or start tracking. The home screen's behavior is already specified by the in-flight `specify-gymtracker` delta specs (`progress-and-navigation` "Home screen"; `session-tracking` "Single in-progress session") and documented in `guidelines/SPEC.md` §7.1. This change wires the home screen to the existing service layer.

## What Changes

- Replace the placeholder `src/app/(tabs)/workouts/index.tsx` with the real home screen:
  - All active plans shown as cards sorted in MRU order (from `getActivePlans()`), each card showing the plan title and, when available, the estimated workout duration.
  - The Workouts tab's app bar is titled "Workout plans" and carries the create action as a "+" symbol in the app bar (navigates to `/workouts/create`); the screen body has no header of its own and its visible text never repeats the word "workout".
  - Card tap: with no in-progress session, `startSession(planId)` starts tracking and pushes `/workouts/tracking/[programId]`. With an in-progress session, a popup offers to **resume** (push the in-progress plan's tracking screen), **complete** (`completeSession`), or **discard** (`deleteSession`) it; no new session is started while one is in progress.
  - Card long-press: a context menu with **View** (`/workouts/view/[programId]`), **Edit** (`/workouts/edit/[programId]`), and **Delete** (confirmation dialog, then `deletePlan`; the service decides soft vs hard removal).
  - The same resume/complete/discard popup is presented on app startup, since the home screen is the landing route.
  - A vertically centered empty state when no active plans exist ("No plans yet." + a create button), prompting plan creation without repeating the word "workout".
  - The list refreshes whenever the screen gains focus, so it is current after returning from create/edit/tracking (MRU order shifts once a session completes).
- **Out of scope:** no changes to the view/edit/tracking/progress screens (they remain placeholders until their own changes), no service, DB, or schema changes, no new dependencies.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `app-foundation`: the "App boots and navigates" requirement changes — the Workouts home screen is no longer a stub: under an app-bar title of "Workout plans" it displays active plan cards in MRU order with title and estimated duration, provides plan creation via a "+" action in the app bar, starts tracking on card tap (subject to the single in-progress session rule, with the resume/complete/discard choice on app startup and on card tap), and offers View/Edit/Delete on card long-press. The other routes may remain stubs at this stage.

## Impact

- Affected code: `src/app/(tabs)/workouts/index.tsx`, `src/app/(tabs)/_layout.tsx` (tab screen options: title + "+" header button), and new home-screen components under `src/components/` (plan card, create button). It consumes the already-implemented service methods `getActivePlans`, `startSession`, `sessionInProgress`, `completeSession`, `deleteSession`, and `deletePlan` from `src/services/`.
- Affected specs: `openspec/specs/app-foundation/` (via this change's delta).
- Dependencies: none new — `expo-router` navigation and React Native core `LongPressable`/`Alert`.
- Follow-up: the view/edit/tracking/progress screens are each implemented by their own later changes; the routes they navigate to already exist.
