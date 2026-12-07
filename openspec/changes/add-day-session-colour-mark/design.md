# Design

## Context

`SummaryCard` already takes an optional `markColor` and draws the circle (home plan cards pass it). The home screen gets the colour from `PlanCard.colorSlot`, and the calendar from `CalendarDay.colorSlot`; both come from `chainColorSlots()` and are mapped to a colour by `planColor` in the screen. The day screen's `SessionSummary` has no slot and the screen passes no `markColor`, which is the whole gap: it is the same widget, just not fed. See proposal.md.

## Goals / Non-Goals

**Goals:**
- The day-screen cards show the same circle, same colour, as the plan's home card.

**Non-Goals:**
- No change to `SummaryCard`, the palette, the calendar or the home screen.
- No colour on the session detail screen.

## Decisions

- **Carry a slot, not a colour, in `SessionSummary`** (as `PlanCard` and `CalendarDay` do): colours are computed, never stored, and the screen maps the slot with `planColor`. Alternative: look the colour up in the screen via the plan id; rejected, it duplicates the chain logic outside the service layer.
- **`getDaySessions` selects `s.workout_id` and looks it up in `chainColorSlots()`**, as `getCalendarDays` does. The slot is mandatory on the type; a corrupt chain falls back to 0, as `getActivePlans` does, so a card always has a circle. Alternative: optional slot with no circle on a corrupt chain; rejected, it would make the day screen differ from the home card for the same plan.

## Risks / Trade-offs

- [`chainColorSlots()` is computed once per day-screen load] → it is already computed per home and calendar load; the plan table is small.
- [The app-foundation spec's "modulo 7" wording is stale against the 5-colour palette] → out of scope here; the new requirement says "palette size".
