# Proposal

## Why

The plan view screen (`workouts/view/[programId]`) is still a placeholder, although the home card context menu already pushes it. It is also the only place an archived plan can be seen and reactivated, so plan history is unreachable until it works. The service layer already provides everything it needs (`getPlanDetail`, `reactivatePlan`).

## What Changes

- Replace the placeholder `src/app/workouts/view/[programId].tsx` with a read-only view: plan title, a link under the title to the parent plan (when there is one, archived or not), and one exercise block per exercise in order showing name, tips, sets, reps, and rest.
- The parent link pushes the parent's view screen, so the user can walk back through the chain.
- When the viewed plan itself is archived, show a "Reactivate" button. It asks for confirmation, then calls `reactivatePlan(plan.id)` and returns to the previous screen. Errors are shown with `Alert.alert`.
- The screen reloads on focus so it never shows stale data after a reactivation deeper in the stack.
- Add a presentational `ExerciseBlock` component in `src/components/` (`exercise-block.tsx`) for the read-only exercise card, so the tracking screen can reuse the visual style later.
- A missing plan shows a "Plan not found" message.
- App bar title "Plan".
- The placeholder's stub links to edit and tracking are dropped; the view is read-only, and edit/track stay reachable from the home card.
- `PlanDetail` gains an additive `archived: boolean` (set by `getPlanDetail`) so the screen knows whether the viewed plan can be reactivated. No DB, schema, or dependency changes.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `progress-and-navigation`: the "Plan view screen" requirement (defined in the in-flight `specify-gymtracker` delta) is implemented as a working screen, with screen-level detail on the reactivate flow and missing plans.
- `app-foundation`: "App boots and navigates" is modified so `workouts/view/[programId]` is a working screen rather than a stub.

## Impact

- Affected code: `src/app/workouts/view/[programId].tsx` (placeholder replaced), new `src/components/exercise-block.tsx`, `src/app/_layout.tsx` (title option), `src/services/types.ts` and `src/services/workout.ts` (additive `archived` field).
- Overlap: `implement-workout-creation` and `implement-workout-edit` are in progress and also modify "App boots and navigates" and `_layout.tsx`; this change's delta lists home, create, edit, and view as working screens and must not revert their uncommitted edits.
- Dependencies: none added.
