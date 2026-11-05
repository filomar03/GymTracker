# Proposal

## Why

While tracking, the user cannot see how long the workout has been going. The session detail screen already shows the recorded duration ("N min") after the fact; the same figure live, next to the plan title, lets the user pace the session.

## What Changes

- The tracking screen shows the session's elapsed time in whole minutes (e.g. `"12 min"`) next to the plan title, counted from the session's start.
- The figure keeps updating while the screen is open, with no user action and independently of rest timers.
- No change to the database, services or the session's recorded duration.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `session-tracking`: "Tracking screen opens the in-progress session" also requires the live elapsed-minutes figure beside the plan title.

## Impact

- `src/app/workouts/tracking/[planId].tsx` (header row), `src/hooks/use-tracking-session.ts` (expose the session start and a clock that ticks without a running timer), reuse of `formatDuration` in `src/utils/date.ts`.
- `guidelines/SPEC-LLM-v2.md` §4.5 (R-TRK-1/R-TRK-2 area) updated in the same change; `guidelines/db_schema` untouched.
- Tests: tracking screen/hook tests and the test catalogue (`guidelines/test catalog`).
