# Proposal

## Why

From a past session there is no way to look at the plan version that was tracked, or to bring it back once it has been archived; the only path to an archived version is the parent links of the view screen. Reactivating an archived plan that is still the last version of its chain (deleted with sessions, R-PLAN-DELETE) also needlessly clones it, adding an identical version to the chain instead of simply un-archiving it.

## What Changes

- On the session detail screen (R-SESS-*), the plan title becomes tappable and opens the view screen of the session's plan version (`workouts/view/[programId]`).
- No view-screen change in behaviour: it already shows Reactivate when the viewed version is archived (R-VIEW-3) and nothing for an active one.
- Reactivation (R-PLAN-REACTIVATE) gains a branch: when the archived plan is the tail of its chain (it has no child), it is made active again in place (its hidden flag is cleared); no clone is created and the chain is unchanged. Otherwise reactivation clones it as today.
- The reactivation confirmation text matches the outcome: un-archiving in place vs. creating a copy as the new active version.
- `guidelines/SPEC-LLM.md` and `guidelines/SPEC.md` are updated at apply time (R-PLAN-REACTIVATE, R-SESS-*, the `reactivatePlan` service row).

## Capabilities

### New Capabilities

### Modified Capabilities
- `service-layer`: "WorkoutService owns the plan lifecycle" — reactivation of an archived chain tail un-archives it in place instead of cloning.
- `progress-and-navigation`: "Session detail tabs" — the plan title opens the plan's view screen; "View screen reactivation" — the outcome depends on whether the viewed plan is the chain tail, and the confirmation says which.

## Impact

- `src/services/workout.ts`: `reactivatePlan` branches on whether the plan has a child; returns the plan's own id in the in-place case.
- `src/app/progress/session/[sessionId].tsx`: title wrapped in a pressable link to `/workouts/view/${replay.planId}` (`SessionReplay.planId` already exists).
- `src/app/workouts/view/[programId].tsx`: confirmation message chosen by tail vs. non-tail (needs to know whether the viewed plan has a child).
- `src/services/types.ts` / `getPlanDetail`: exposes whether the plan has a child, if not already derivable.
- Specs: `openspec/specs/service-layer`, `openspec/specs/progress-and-navigation`, `guidelines/SPEC-LLM.md`, `guidelines/SPEC.md`.
- No schema change, no new dependencies.
