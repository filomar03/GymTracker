# Proposal

## Why

The Progress day screen is only an intermediate list. Today, opening a session from it pushes the detail on top, so Back returns to the day list, and leaving the day screen (switching tab, opening a screen over the tabs such as tracking from the Resume card) leaves it parked in the Progress stack, so coming back to Progress shows a stale day list instead of the calendar. The calendar should always be where the user returns to.

## What Changes

- Choosing a session on the day screen **replaces** the day screen with the session detail instead of pushing over it, so Back from the detail goes to the calendar.
- When the day screen **loses focus** for any reason (tab switch, a screen opened over the tabs), it is **popped**, so returning to the Progress tab or to the tabs shows the calendar.
- **BREAKING (navigation behaviour):** the day screen no longer survives a tab round trip; the scenario "Card shown throughout a tab round trip from the day screen" changes accordingly.
- Unchanged: long-press delete on the day screen reloads in place (the screen still has focus); deleting from the session detail still returns to the calendar (R-SESS-6); the single-session day still opens the detail directly from the calendar.

## Capabilities

### New Capabilities

### Modified Capabilities
- `progress-and-navigation`: "Day screen session list" (opening a session replaces the day screen; the day screen is dismissed when it loses focus) and "Resume card is shared across all tab screens" (the tab round-trip scenario no longer returns to the day screen).

## Impact

- `src/app/(tabs)/progress/day/[date].tsx` (card tap, focus-loss pop).
- `guidelines/SPEC-LLM.md` (R-DAY-2, R-DAY-4 area, R-HOME-8 mention) and the draft `guidelines/SPEC-LLM-v2.md` (§4.7).
- No data, service or dependency changes.
