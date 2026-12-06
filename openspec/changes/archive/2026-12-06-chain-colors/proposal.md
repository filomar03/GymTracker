# Proposal

## Why

Every highlighted day on the Progress calendar is the same Accent blue, so you can't tell at a glance which workout a day belongs to. Giving each workout chain its own colour on the calendar, with a matching colour mark on its home card, links the two screens at a glance.

## What Changes

- **Plan colour:**
  - Every plan chain gets a colour from a fixed palette of 7 distinct colours, none of them the app's Accent.
  - The colour is **computed, never stored**: rank the chain roots (plans without a parent, active or hidden) by id, and take that rank mod 7. The palette cycles after 7 chains.
  - Every version of a chain has its root's colour, so editing (modify-as-clone), renaming, archiving or reactivating a plan never changes any colour.
  - Colours shift only when a chain's root row disappears, which happens only when a never-tracked plan is deleted (deferred hard delete).
- **Progress calendar:**
  - A day with exactly one completed session is filled with that session's chain colour instead of Accent.
  - A day with two or more completed sessions keeps the Accent fill, **even when they belong to the same chain**.
  - Nothing new is drawn: the same day circle, with only its fill colour changed. The day number stays white, today's ring and tapping stay as they are.
  - The calendar in the date-picker dialog doesn't change.
- **Home screen:**
  - Each plan card shows a small filled circle in its chain colour, in the card's top-right corner.
  - It's decorative: it's hidden from screen readers, and the card's text and actions don't change.
- No database change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-layer`: new reads give each plan card its chain's colour slot, and give each calendar day its session count plus, for a single session, its chain's colour slot.
- `progress-and-navigation`: single-session calendar days take their chain's colour.
- `app-foundation`: home plan cards show their chain's colour mark.

## Impact

- **Services:**
  - `src/services/chain.ts`: the chain-root rank.
  - `src/services/workout.ts`: `getActivePlans` adds `colorSlot` to `PlanCard`.
  - `src/services/tracking.ts`: a new `getCalendarDays(year, month)`. `getSessionDays` is kept for its current callers.
  - `src/services/types.ts`.
- **Theme and utils:**
  - `src/constants/theme.ts`: the `PlanPalette` of 7 colours.
  - `src/utils/plan-color.ts`: slot → colour, mod 7.
- **Components:**
  - `src/components/month-calendar.tsx`: an optional per-day fill colour.
  - `src/components/summary-card.tsx`: an optional corner colour mark.
  - `src/app/(tabs)/progress/index.tsx` and `src/app/(tabs)/workouts/index.tsx`.
- **Docs:**
  - `guidelines/SPEC-LLM-v2.md`: R-HOME-2, R-PROG-2, R-CMP-CALENDAR, plus a new rule on chain colours.
  - `guidelines/test catalog`.
  - `guidelines/db_schema` stays as it is.
- **Tests:** service, util, component and screen tests.
