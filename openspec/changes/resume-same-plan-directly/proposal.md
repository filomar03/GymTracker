# Proposal

## Why

While a session is in progress, tapping the home card of the very plan being tracked shows the "In progress" choice (Resume, Complete, Discard), so the user needs a second tap on Resume to get back to the workout they are obviously trying to continue. The choice only makes sense when the tapped plan is a different one.

## What Changes

- While a session is in progress, a tap on the plan card of the plan being tracked **opens the session on the tracking screen directly**, as the Resume card does.
- "The plan being tracked" means the same plan chain: if the plan was edited during the session (so its card shows a newer version), tapping that card still resumes the session, on the version it was started on.
- A tap on any **other** plan's card still shows the choice (Resume, Complete, Discard, Cancel), unchanged. The Resume card's tap and hold are unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `app-foundation`: "Home screen resolves an in-progress session": a tap on the tracked plan's card resumes directly; only other plans' cards show the choice.

## Impact

- `src/services/tracking.ts` (or `workout.ts`): a read telling whether the in-progress session belongs to a plan's chain, so the screen never queries the database itself (R-LAYER-1).
- `src/app/(tabs)/workouts/index.tsx` (`handleCardTap`).
- Tests: UI-H05 / UI-H20 keep tapping another plan's card; a new UI-H entry for the tracked plan's card; a service test; UI-H08 (KB-9) re-checked.
- Docs: R-HOME-5 and R-HOME-7 in `guidelines/SPEC-LLM-v2.md`.
