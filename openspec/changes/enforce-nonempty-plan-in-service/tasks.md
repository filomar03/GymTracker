# Tasks

## 1. Service validation

- [ ] 1.1 In `validatePlanInput` (`src/services/workout.ts`), throw "A plan needs at least one exercise" when `input.exercises` is empty; verify with `npx tsc --noEmit` and by calling `createPlan({title: "x", exercises: []})` (throws, no `WorkoutPlan` row added)
- [ ] 1.2 Verify `modifyPlan(id, {title, exercises: []})` throws and leaves the plan, its exercises and the chain unchanged (no clone, original not hidden)

## 2. Form and docs

- [ ] 2.1 Align the `PlanForm` empty-list dialog wording with the service message; verify by saving an empty form on the create screen
- [ ] 2.2 Run `npx expo lint` and `npx tsc --noEmit`
