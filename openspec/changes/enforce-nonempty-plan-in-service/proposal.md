# Proposal

## Why

R-PLAN-VALIDATE requires create and modify to reject an empty exercise list, and R-LAYER-2 makes the service layer responsible for keeping inconsistent data out of the database. Today only `PlanForm` checks it; `createPlan` and `modifyPlan` accept `exercises: []` and persist a plan with no exercises.

## What Changes

- `createPlan` and `modifyPlan` reject an input with no exercises, persisting nothing, with a clear error message.
- The form keeps its own early check (same wording) so the user is told before any service call; the service is the authority.
- The service-layer spec states the validation rules explicitly (title, exercise names, sets, reps, rest, non-empty list), including that nothing is written on rejection.

## Capabilities

### New Capabilities

### Modified Capabilities
- `service-layer`: WorkoutService validation of plan input now explicitly includes the non-empty exercise list, enforced regardless of the caller.

## Impact

- `src/services/workout.ts` (`validatePlanInput`).
- `src/components/plan-form.tsx`: wording of the empty-list message aligned with the service (no behaviour change).
- No data, schema or dependency changes.
