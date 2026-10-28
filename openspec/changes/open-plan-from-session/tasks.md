# Tasks

## 1. Service: reactivate an archived tail in place

- [x] 1.1 In `reactivatePlan` (`src/services/workout.ts`), after the exists/archived guards, if `getChild(planId)` is null set `hidden: 0` on the plan and return `planId`; otherwise keep the clone path. Update the doc comment (both branches, returns the active plan's id); verify with `npx tsc --noEmit`
- [x] 1.2 Add `hasChild: boolean` to `PlanDetail` (`src/services/types.ts`) and set it in `getPlanDetail` from `getChild`; verify with `npx tsc --noEmit`

## 2. Screens

- [x] 2.1 In `src/app/progress/session/[sessionId].tsx`, wrap the title in a `Pressable` (`accessibilityRole="link"`) pushing `/workouts/view/${replay.planId}`, title kept at title size in the accent colour; verify on a device/emulator that tapping the title opens the session's plan version and Back returns to the session
- [x] 2.2 In `src/app/workouts/view/[programId].tsx`, choose the confirmation message from `plan.hasChild` ("This version becomes the active version again." vs. the current copy message); verify on a device/emulator: delete a plan that has sessions, open one of its sessions, tap the title, Reactivate → the same plan is back on home with its "Last tracked" date and estimate, and no extra version appears in the view's "From:" chain; for an archived version with a child, Reactivate still creates a copy
- [x] 2.3 Run `npx expo lint` and `npx tsc --noEmit` and fix any findings

## 3. Guidelines

- [x] 3.1 Update `guidelines/SPEC-LLM.md`: R-PLAN-REACTIVATE (tail with no child → un-hide in place; otherwise clone), the `reactivatePlan` service row ("returns the active plan's id"), R-VIEW-3 (outcome-specific confirmation), and a new R-SESS rule in §8.8 for the title link; verify with `grep -n "clone id\|R-PLAN-REACTIVATE" guidelines/SPEC-LLM.md`
- [x] 3.2 Update `guidelines/SPEC.md` to match: the reactivation rule, the View screen's Reactivate behaviour, and the Session screen's title link; verify by reading the edited sections
