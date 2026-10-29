# Proposal

## Why

The only way to delete a completed session is to long-press its card on the day screen (R-DAY-3). A day with exactly one session never shows that screen, because tapping the day opens the session directly (R-PROG-2, R-DAY-1), so its session cannot be deleted at all. The session detail screen is reachable for every completed session and is where the user decides a session is wrong, so the delete action belongs there.

## What Changes

- The Replay tab of the session detail screen gets a **Delete** action next to Edit. It is shown when the view is read-only and hidden while editing, where Cancel and Save take its place.
- Delete asks for confirmation with the day screen's wording ("Delete this session?", `"<title>" and its recorded data will be removed.`, destructive "Delete"). Cancelling changes nothing.
- On confirmation the session is deleted (R-SES-DELETE, which also runs the plan's deferred hard delete) and the user is taken back to the **Progress calendar**, not just one screen back. This holds whether the session was opened from the calendar or from a day screen, so the user never lands on a day screen that has just changed under them. The calendar refetches on focus, so a day with no sessions left stops being highlighted.
- The day screen's long-press delete stays as it is.
- SPEC-LLM.md (a new R-SESS-6, and the known-limitations note on session delete) and SPEC.md are updated to match.

Assumption: Delete is a text action in the destructive colour, placed like Cancel in edit mode, so the filled accent Edit button stays the main action.

## Capabilities

### New Capabilities

### Modified Capabilities
- `progress-and-navigation`: adds deleting a session from its detail screen, with the return to the Progress calendar.

## Impact

- `src/components/replay-view.tsx`: a new `onDelete` prop rendered as the Delete action in the actions row.
- `src/app/progress/session/[sessionId].tsx`: confirm, `deleteSession`, then navigate back to the Progress calendar.
- No service, schema or dependency change (`deleteSession` already exists).
- `guidelines/SPEC-LLM.md`, `guidelines/SPEC.md`.
