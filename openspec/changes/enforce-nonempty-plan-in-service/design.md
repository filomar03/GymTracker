# Design

## Context

`validatePlanInput` in `src/services/workout.ts` runs before the transaction in both `createPlan` and `modifyPlan` and already checks title and per-exercise fields, but never the list length. `PlanForm.handleSave` has its own `exercises.length === 0` dialog.

## Goals / Non-Goals

**Goals:**
- The service rejects an empty list exactly like the other validation errors.

**Non-Goals:**
- Removing the form check; it stays as a courtesy so the user sees the message without a service round trip.
- Changing any other validation rule.

## Decisions

- Add the length check at the top of `validatePlanInput` so it applies to create and modify and runs before any write. Alternative: check inside each function; rejected as duplicated.
- Error message "A plan needs at least one exercise", matching the form's wording.

## Risks / Trade-offs

- [Two places check the same rule] → The service is authoritative; the form check is only a shortcut.
