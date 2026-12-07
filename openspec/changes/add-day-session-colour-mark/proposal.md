# Proposal

## Why

The home screen's plan cards carry a small colour circle in their plan chain's colour, and the Progress calendar fills a single-session day with the same colour. The day screen's session cards, which list a multi-session day, have no circle, so a session cannot be matched to its calendar colour or its home card at a glance.

## What Changes

- Each session card on the Progress day screen shows the same decorative colour circle as a home plan card, in the colour of the session's plan chain (archived plan versions included, as the chain keeps its colour).
- The day-screen read (`getDaySessions`) returns each session's chain colour slot, the way `getActivePlans` and `getCalendarDays` already do; the screen maps the slot to the palette and passes it to the existing shared card.
- No change to the card's layout, tap, hold, or to the home screen and calendar.

## Capabilities

### New Capabilities

### Modified Capabilities
- `progress-and-navigation`: "Day screen session list" gains the colour circle on each session card.

## Impact

- `src/services/types.ts`: `SessionSummary` gains `colorSlot`.
- `src/services/tracking.ts`: `getDaySessions` also selects `workout_id` and maps it through `chainColorSlots()`.
- `src/app/(tabs)/progress/day/[date].tsx`: passes `markColor={planColor(session.colorSlot)}` to `SummaryCard`.
- Tests: `__tests__/screens/day.test.tsx`, the day-sessions service tests; the test catalogue entries.
- Not affected: `SummaryCard` (it already supports `markColor`), the palette, the home and calendar screens.
