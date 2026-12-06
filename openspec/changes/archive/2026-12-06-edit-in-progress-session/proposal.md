# Proposal

## Why

While a session is in progress, the only way to fix what was recorded so far (a mistyped reps value, a weight, feedback, or a start time that was wrong because the session was started late) is to complete it first and then edit it under Progress. The session detail screen can already edit everything. This change lets the user open it for the session in progress from the Resume card, without breaking R-PROG-2b: the session in progress still appears nowhere under Progress.

## What Changes

- The in-progress choice shown on **Resume card hold** gains an `"Edit"` option. It pushes the session detail screen of the session in progress. The same choice shown on plan-card tap (R-HOME-7) does **not** get it.
- The Resume card's Edit option is the **only** way to open the session detail screen for a session in progress. The Progress calendar and day screen still never lead to it (R-PROG-2b). A plain route or deep link to the in-progress session shows "Session not found", which fixes KB-11.
- On the session detail screen, a session in progress:
  - Replay: Edit makes reps, weight and feedback editable as today, plus a single `"Started"` field. There is no `"Ended"` field: the end cannot be edited and stays null until the session is completed. A start in the future blocks saving, with a toast.
  - Graphs: the tab stays, but instead of graphs it shows one message, `"Graphs are available once the session is complete"`.
  - No Delete action. Discarding stays in the Resume card's hold dialog.
  - Header: `"<date> · <start time> · In progress"` instead of a duration.
- Service: `setSessionDates` / `applyReplayChanges` accept a new start for the session in progress, as long as it is not after the current time. They still reject any end for it, so only completing a session ends it.
- Saving a new start moves the session's start everywhere it is read: the Resume card's "Started …" line, the tracking screen's elapsed minutes, and, once the session is completed, its Progress day.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `progress-and-navigation`: the Resume card hold gains Edit, and the session detail screen gets an in-progress mode (Started field only, Graphs placeholder, no Delete, "In progress" header). "Session in progress is hidden from Progress" now names the Resume card's Edit as the only way to open its detail.
- `service-layer`: rewriting session dates also accepts a new start, no later than now, for the session in progress. Its end stays unwritable.

## Impact

- **Spec**: `guidelines/SPEC-LLM-v2.md` changes R-HOME-7, R-PROG-2b, R-SES-RECORD, §4.8 preamble, R-SESS-2/3/4/6/7 and R-CMP-RESUME. `guidelines/db_schema` does not change, because no table, column or constraint changes.
- **Code**:
  - `src/components/in-progress-choice.ts` and `src/components/resume-card.tsx`: the Edit option, on hold only.
  - `src/utils/routes.ts`: a session route marked as opened from the Resume card.
  - `src/app/progress/session/[sessionId].tsx`: route guard, header, Delete, Graphs placeholder.
  - `src/components/replay-view.tsx`: the Started field without an Ended field.
  - `src/utils/replay-draft.ts`: diff and the future-start check.
  - `src/services/tracking.ts`: `setSessionDates`.
- **Tests and docs**: SS-18 and C-R07 change meaning. UI-SD10 (KB-11) becomes a passing test. New catalogue entries cover the service, the dialog, the screen's in-progress mode and the Graphs placeholder. `guidelines/known bugs` closes KB-11, and `guidelines/test catalog` gets the new entries.
- **No** new dependencies, no native changes, no data migration.
