## Context

Replay edit holds a local draft (`utils/replay-draft.ts`: `toDraft`, `diff`) and reports only changed values as `ReplayChanges`; the session screen saves through `applyReplayChanges` (`services/tracking.ts`). `SessionReplay` has no start/end today; the screen header gets the start separately. Timestamps are UTC ISO strings, shown and grouped by local day (R-DB-TIME, R-SES-DAY). The datetimepicker dependency was dropped in 1e03a58, and the app has dialogs but no toast.

## Goals / Non-Goals

**Goals:** edit start and end of a completed session with date and time pickers inside the existing Edit/Save/Cancel flow, with all-or-nothing validation reported by a toast.

**Non-Goals:** editing dates of an in-progress session, overlap checks with other sessions, schema changes.

## Decisions

- **Native pickers, re-added.** `@react-native-community/datetimepicker` (installed with `npx expo install` for the SDK-compatible version) in date mode, then time mode (on Android two successive dialogs; on iOS a compact picker). Because pickers only yield real dates, malformed or blank input is impossible and needs no parsing. Cost: a development build is required, not Expo Go. The Started/Ended fields are pressable rows showing the local date and time (`formatStartedAt`-style helper in `utils/date.ts`).
- **Toast component** (`src/components/toast.tsx`, host mounted next to `DialogHost`, imperative `showToast(message)` like `showDialog`): non-blocking, themed, auto-dismiss after ~3 s, replaces a visible toast. Used here for validation reasons; other validation errors keep using dialogs.
- **Draft holds instants; `diff` compares them.** Untouched fields are not rewritten, so the stored end keeps its seconds and the original ISO text. Edited values are written as `toISOString()`.
- **Validation in two layers:** the draft check reports the reason as a toast (end < start, end in future) and aborts the whole save before anything is written; the service re-checks (R-SES-RECORD style, rejects in-progress sessions) and writes nothing on error. The start/end write is applied first in `applyReplayChanges`, validated before any set write, so a bad date leaves everything unchanged.
- **`SessionReplay` gains `startedAt` and `endedAt`**; `ReplayChanges` gains optional `startedAt` / `endedAt`. The screen reloads the replay after save, so the header, calendar and graphs read the new values.
- **Future end rule:** end ≤ now, so a completed session cannot claim to end later than reality; start ≤ end covers the start.

## Risks / Trade-offs

- Moving a session to another day while its detail is open: the detail stays open (reload by id), the calendar updates on next focus.
- Graphs window is computed from the opened session's start; it is recomputed from the reloaded replay.
- Typing a full date is clumsier than a picker; acceptable for a rare correction.
