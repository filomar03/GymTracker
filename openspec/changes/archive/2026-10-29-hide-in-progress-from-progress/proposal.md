# Proposal

## Why

A session being tracked is unfinished: it holds half-recorded sets and no end time. Today it already shows up in the Progress calendar, on the day screen (as an "in progress" card), in the session detail (Replay and Graphs) and in other sessions' graphs, mixing unfinished data with finished history. It should only count as history once it is completed. The Resume card is how the user gets back to it meanwhile.

## What Changes

- The Progress calendar does not highlight a day for a session that is still in progress.
- The day screen does not list a session in progress, and tapping a day never opens it.
- A session in progress has no session detail (Replay/Graphs) reachable from Progress.
- The exercise history behind the Graphs view no longer contains the values held by a session in progress.
- Completing the session (from tracking or from the Resume card's hold dialog) makes it appear in all of these; discarding leaves no trace.
- The Resume card, the in-progress choice dialog and the tracking screen are unchanged.
- The "in progress" card state on the day screen is removed (it can no longer occur).
- SPEC-LLM.md (R-SES-HISTORY, R-PROG-2, R-PROG-3, R-DAY-*, R-SESS-*) and SPEC.md are updated to match.

Assumption: a session "in progress" is the one without `ended_at` (R-INV-4); "finished" means completed.

## Capabilities

### New Capabilities

### Modified Capabilities
- `progress-and-navigation`: calendar highlighting, day screen list, opening a day, session detail and Graphs exclude the session in progress; Resume-card scenario about the day screen updated.
- `service-layer`: day/month session reads and exercise history exclude the session in progress.

## Impact

- `src/services/tracking.ts`: `getSessionDays`, `getDaySessions`, `getExerciseHistory` filter on `ended_at IS NOT NULL`.
- `src/app/(tabs)/progress/day/[date].tsx`, `src/components/` day card: remove the in-progress card label if present.
- `guidelines/SPEC-LLM.md`, `guidelines/SPEC.md`.
