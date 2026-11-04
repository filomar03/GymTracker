# Proposal

## Why

A session's start and end times are fixed by the moment the user tapped Start and Complete. When a workout is logged late or the user forgot to complete it, the session sits on the wrong day or has a wrong duration, and Replay already lets every other recorded value be corrected (R-SESS-4).

## What Changes

- Replay's Edit mode gains two fields, "Started" and "Ended", prefilled with the session's local start and end (device timezone, R-DB-TIME / R-SES-DAY). Tapping a field opens a native date picker and then a time picker; no typing.
- Save checks the dates (end not before start, end not in the future). On failure **none of the dates is edited and nothing is saved**: a toast states the reason and Edit mode stays open. Otherwise only what changed is written, as UTC ISO-8601 instants.
- A new non-blocking toast component shows the reason (the app only has dialogs today).
- `@react-native-community/datetimepicker` is re-added (removed in commit 1e03a58 with the old graph date field); it needs a development build, not Expo Go.
- The service layer gains a validated write for a completed session's start and end; `applyReplayChanges` carries it with the set and feedback changes.
- After saving, the screen header, the Progress calendar, the day screen and Graphs reflect the new dates (the session may move to another day; the open detail stays open).
- Specs: SPEC-LLM-v2.md R-SES-RECORD, R-SESS-2 and R-SESS-4 are extended.
- No schema change.

## Capabilities

### New Capabilities

### Modified Capabilities
- `progress-and-navigation`: "Editing a session in Replay" gains start/end pickers, validation and the effect on the date shown.
- `app-dialogs`: a toast requirement (non-blocking, auto-dismissing message).
- `service-layer`: session recording gains a validated start/end rewrite for completed sessions.

## Impact

- `src/components/replay-view.tsx`, `src/utils/replay-draft.ts`, `src/components/toast.tsx` (new), `package.json` (datetimepicker), `src/services/tracking.ts`, `src/services/types.ts` (`SessionReplay` start/end, `ReplayChanges`), `src/app/progress/session/[sessionId].tsx` (header refresh).
- `guidelines/SPEC-LLM-v2.md`; `guidelines/db_schema` unchanged.
- Tests in `__tests__/` and their catalogue entries.
