# Design

## Context

- `reactivatePlan(planId)` (`src/services/workout.ts`) always clones the archived plan under the chain's current tail and hides the old tail if it was active; it returns the clone id. Its only caller is the view screen, which then calls `router.back()` and ignores the id.
- An archived plan with no child exists only through R-PLAN-DELETE's "tail has sessions → hide" branch. It is the chain tail and the chain has no active plan, so un-hiding it alone restores "one active plan per chain" and satisfies I1 (R-INV-3) trivially (an active plan never violates it).
- `SessionReplay.planId` (the session's plan version) is already returned by `getSessionReplay`; the session screen renders `replay.workoutTitle` as a plain title.
- `PlanDetail` carries `archived` and `parent`, but not whether the plan has a child.
- Routes: `workouts/view/[programId]` and `progress/session/[sessionId]` are both root-stack screens, so pushing the view from a session stacks on top and Back returns to the session.

## Goals / Non-Goals

**Goals:**
- One-tap path from a session to its exact plan version, reusing the existing view screen and its Reactivate control unchanged in placement and visibility.
- Reactivating an archived tail restores the same plan (same id, sessions, MRU position, estimate) rather than a session-less clone.

**Non-Goals:**
- Changing reactivation of a plan that has a child (still clones under the current tail).
- Linking titles elsewhere (day screen cards, Graphs).
- Navigating to the reactivated plan or to home after reactivation (the view still goes back).

## Decisions

- **Tail test = "has no child"**, via the existing `getChild(planId)` helper, inside the same transaction. In the no-child branch: `updateRow("WorkoutPlan", planId, { hidden: 0 })` and return `planId`. The archived/exists guards stay first, so an active or missing plan still throws. The return type stays `number` (the now-active plan's id in both branches), so the signature is unchanged.
- **Session title as a link**: wrap the existing title `ThemedText type="title"` in a `Pressable` (`accessibilityRole="link"`) that pushes `/workouts/view/${replay.planId}`. Keep the title size; show it in the accent colour so it reads as tappable, matching the view screen's "From:" link role. Alternative — a separate "View plan" button under the title — rejected: the user asked for the title itself to be the link.
- **Confirmation wording**: `PlanDetail` gains `hasChild: boolean` (set in `getPlanDetail` from `getChild`). The view screen picks the message: no child → `"This version becomes the active version again."`; child → the current `"A copy of this version becomes the active version of the plan."`. Title and button stay `"Reactivate <title>?"` / `"Reactivate"`. Alternative — one neutral message — rejected: the outcomes differ visibly on home (history kept vs. fresh copy).
- **After reactivation** the view keeps `router.back()`; from a session, that returns to the session screen, whose title still links to the (now active) version.
- **Guidelines**: `SPEC-LLM.md` R-PLAN-REACTIVATE gets the tail branch; the `reactivatePlan` service row ("returns the clone id") becomes "returns the active plan's id"; §8.8 gets a rule for the title link; R-VIEW-3 notes the outcome-specific confirmation. `SPEC.md` gets the matching human-facing edits.

## Risks / Trade-offs

- [The in-place branch makes the chain's tail active again while its sessions keep pointing at it] → Intended: MRU and estimate are per plan version, so the restored plan shows its own history again.
- [Callers relying on reactivation always returning a new id] → None: the only caller ignores the return value.
- [Title in accent colour at title size may look heavy] → Easy to tone down at apply time; the spec only requires that it is presented as a link.
