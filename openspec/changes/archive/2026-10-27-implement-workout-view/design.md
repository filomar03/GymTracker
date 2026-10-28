# Design

## Context

See proposal.md. Relevant current state:

- `getPlanDetail(planId): PlanDetail | null` returns `{ id, title, parent: { id, title } | null, exercises: ExerciseBlock[], canReactivateParent }` for any plan version, active or archived. `canReactivateParent` is true exactly when the parent exists and is hidden.
- `reactivatePlan(planId): number` clones an archived plan as a child of its chain's current tail, hides the old tail if it was active, and throws if the plan is missing or not archived.
- The home screen pushes `/workouts/view/${plan.id}` from the card context menu and refetches with `useFocusEffect`. Screens follow the same conventions: thin screen, service calls only, `Alert.alert` for errors and confirmations, `ThemedView`/`ThemedText`/`Spacing`, rounded-12 `backgroundElement` cards (`PlanCard`), filled `#3c87f7` buttons.
- `ThemedText` already has `title` and `link` variants.

## Goals / Non-Goals

**Goals:**
- A read-only, thin view screen built from service data, matching the home and create visual language.
- A reusable presentational exercise block.

**Non-Goals:**
- No edit/track/delete actions on the view screen; the plan detail does not say whether the viewed plan is active, so offering them would need a service change.
- No DB or schema changes; the only service change is the additive `PlanDetail.archived` field (decision 4).
- No unit formatting beyond seconds for rest (e.g. "90 s").

## Decisions

### 1. Load on focus, not once
- **Choice:** Hold `PlanDetail | null | undefined` in state and refresh it via `useFocusEffect` (same pattern as home).
- **Why:** The user can walk the parent chain (view T → view P) and reactivate from a deeper screen; when they come back, the earlier view must reflect the new state (its `canReactivateParent` may have changed). The DB is synchronous, so a refetch is cheap. Alternative: load once in a `useState` initializer like edit — rejected because it shows stale data after going back.

### 2. `ExerciseBlock` component
- **Choice:** `src/components/exercise-block.tsx` takes an `ExerciseBlock` (service type, imported as a type) and renders a `backgroundElement` card: name (semibold), tips in `textSecondary` when present, then one line "`{sets} × {reps}` · rest `{restSecs}` s". Pure props, no state.
- **Why:** Mirrors `PlanCard`; the tracking screen also shows non-editable exercise blocks and can reuse the styling. Alternative: inline in the screen — rejected for that reuse.

### 3. Parent link
- **Choice:** Under the title, a `ThemedText type="link"` "From: {parent.title}" pressable that does `router.push(`/workouts/view/${parent.id}`)`.
- **Why:** Spec requires a link under the title; push (not replace) keeps back navigation along the walked chain.

### 4. Reactivate flow
- **Choice:** Add `archived: boolean` to `PlanDetail` (`plan.hidden !== 0` in `getPlanDetail`). When the viewed plan is archived, show a filled "Reactivate" button below the parent link. Pressing shows `Alert.alert` with Cancel / Reactivate (explaining that a copy of this version becomes the active version). On confirm: `reactivatePlan(plan.id)`, then `router.back()`; on `Error`, `Alert.alert("Could not reactivate plan", message)`.
- **Why:** The control belongs on the version being reactivated: the user walks the parent links to an old version, reads it, and reactivates it there. Putting it on the child (via `canReactivateParent`) reactivated a plan the user was not looking at. `canReactivateParent` stays in `PlanDetail`, unused by this screen. Reactivation replaces the chain's active plan on home, so an explicit confirmation avoids accidental taps. Returning to the previous screen matches create/edit; when that is home, the focus refetch shows the clone; when it is an earlier view, decision 1 refreshes it.

### 5. App bar
- **Choice:** `options={{ title: "Plan" }}` on `workouts/view/[programId]` in `_layout.tsx`; the plan title is rendered in the body (`type="title"`) so the parent link sits directly under it.

## Risks / Trade-offs

- [Stale ids after reactivation deeper in the stack] → Focus refetch; an archived plan still renders, so no screen breaks.
- [No edit entry from view] → Accepted; edit stays on the home context menu. Adding it later needs an "is active" flag on `PlanDetail`.
- [Overlapping uncommitted work in `_layout.tsx`] → One-line additive edit; do not revert other changes' edits.

## Migration Plan

1. Add `exercise-block.tsx`.
2. Rewrite the view screen and set the app bar title.
3. Verify with `npx tsc --noEmit`, `npx expo lint`, and a manual pass. Rollback: revert the three files; no data changes.
