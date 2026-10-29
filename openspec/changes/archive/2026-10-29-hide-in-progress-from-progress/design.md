# Design

## Context

`getSessionDays`, `getDaySessions` and `getExerciseHistory` in `src/services/tracking.ts` read every `Session` row, completed or not. The Progress calendar, day screen and Graphs view consume them directly, so the filter belongs in the service layer (R-LAYER). `getSessionReplay` is only reached through a session route, which Progress can no longer produce for an unfinished session. Seeds and "last tracked" already use completed sessions only (R-SES-SEED, R-SES-FEEDBACK).

## Goals / Non-Goals

**Goals:**
- A session appears in Progress (calendar, day, detail, graphs) only once `ended_at` is set.
- Completing or discarding refreshes those views, as it does today.

**Non-Goals:**
- Changing the Resume card, the in-progress choice or the tracking screen.
- Blocking `getSessionReplay` for an in-progress id (the tracking flow does not use it).

## Decisions

- **Filter in SQL with `ended_at IS NOT NULL`** in the three reads. Alternative: filter in screens; rejected, it would duplicate the rule and break R-LAYER.
- **Keep `getSessionReplay` unchanged.** No entry point exists, and a replay of the live session stays harmless.
- **Remove the in-progress label from the day card** since `durationSeconds` is then always present for listed sessions; keep `durationSeconds` optional in the type to avoid churn.
- **Existing refresh wiring is enough**: `useInProgressSessionChange` already reloads the calendar and day screen after Complete/Discard, and completion from the tracking screen refocuses the tabs, which refetches.

## Risks / Trade-offs

- Today's day screen, opened while a session runs, may be empty and show "No sessions on this day"; acceptable and per request.
- Graphs no longer show the live session's partial values; they appear after completion.
