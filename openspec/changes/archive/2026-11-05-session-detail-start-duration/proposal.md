# Proposal

## Why

The session detail header shows only the workout title and the date. The start time and how long the workout lasted are already shown on the day screen's cards but are missing once you open the session.

## What Changes

- The session detail header's date line also shows the start time and the duration next to the date, e.g. "29 October 2026 · 14:32 · 45 min", in the device's local timezone, using the same time and duration formats as the day screen. Both show the recorded duration as plain "N min", without the "≈" the home screen's estimate keeps.
- The duration is the time between the session's start and end (completed sessions only reach this screen). It follows a Replay date edit: after the start or end is changed and saved, the header shows the new values.
- No data, service or schema change; `SessionReplay` already carries `startedAt` and `endedAt`.

## Capabilities

### New Capabilities

### Modified Capabilities
- `progress-and-navigation`: "Session detail tabs" header shows start time and duration beside the date.

## Impact

- `src/app/progress/session/[sessionId].tsx` (header line), `src/utils/date.ts` (a shared local time-of-day formatter and a duration-from-instants helper, reused by the day screen).
- Tests: `__tests__/screens/session-detail.test.tsx`, `__tests__/utils/date.test.ts`; catalogue entries.
- `guidelines/SPEC-LLM-v2.md` (R-SESS header wording, R-SESS-2 / R-DB-TIME display rule if it lists the header).
