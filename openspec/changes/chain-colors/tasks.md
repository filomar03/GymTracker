# Tasks

Catalogue ids below are the next free ones at the time of writing. If another change (for example `remove-finished-set-on-hold`, which takes U-38 and U-39) took one first, use the next free id in that section.

## 1. Chain colour slots (service)

- [x] 1.1 Add `chainColorSlots()` to `src/services/chain.ts`: the recursive CTE of design decision 1, returning plan id → slot. Verify: `npx tsc --noEmit`.
- [x] 1.2 Add `colorSlot` to `PlanCard` in `src/services/types.ts` and set it in `getActivePlans` (design decision 2). Update its doc comments. Verify: `npx tsc --noEmit`.
- [x] 1.3 Add `CalendarDay` and `getCalendarDays(year, month)` to `src/services/tracking.ts` (design decision 3), with the same validation as `getSessionDays`. Verify: `npx tsc --noEmit`.
- [x] 1.4 Add catalogue entries and tests:
  - **SQ-10** (`__tests__/services/workout-reads.test.ts`):
    - Slots are the rank of the roots by id, gaps from clones included.
    - A clone keeps its chain's slot.
    - A hidden tracked chain keeps its slot and doesn't shift others.
    - Hard-deleting a never-tracked root shifts the later chains.
    - Cards carry their slot.
  - **ST-19** (`__tests__/services/time-locality.test.ts`): `getCalendarDays` gives the local days with their counts, the slot only for single-session days, in-progress sessions left out, local-midnight grouping (as `getSessionDays` tests do), and invalid year and month rejected.

  Verify: those test files pass, and `npm run test:coverage` keeps `src/services` at its thresholds.
- [x] 1.5 Add R-PLAN-COLOR to `guidelines/SPEC-LLM-v2.md` §1 (design decision 7), and mention the new reads in §4.1 and §4.2 where the reads are listed. Verify: the text matches the `service-layer` delta.

## 2. Palette and slot → colour

- [x] 2.1 Add `PlanPalette` (7 hex values, design decision 4) to `src/constants/theme.ts`, and `planColor(slot)` to `src/utils/plan-color.ts`. Verify: `npx tsc --noEmit`, and TH-01 still passes (hex values only in the theme).
- [x] 2.2 Add catalogue entry **U-38** (or the next free U id) and its test in `__tests__/utils/plan-color.test.ts`:
  - `planColor` cycles (slot 7 → index 0, slot 8 → index 1).
  - All 7 entries are distinct.
  - None is within a minimum colour distance of `Accent` or of each other.
  - Each has a WCAG contrast ratio of at least 3 against `OnAccent` white.

  If a colour fails, adjust the palette and record the final values in design.md. Verify: the test passes and `src/utils` coverage stays at 100%.

## 3. Progress calendar

- [x] 3.1 Add the optional `dayColors` prop to `src/components/month-calendar.tsx` (design decision 5). Verify: `npx tsc --noEmit`.
- [x] 3.2 In `src/app/(tabs)/progress/index.tsx`, load `getCalendarDays` in place of `getSessionDays`, and build `highlighted` plus `dayColors` (with `planColor`). Verify: `npx tsc --noEmit`.
- [x] 3.3 Add catalogue entries and tests:
  - **C-M10:** `MonthCalendar` fills a highlighted day with its `dayColors` entry, otherwise Accent. The label stays `OnAccent`. Without `dayColors` it renders as before.
  - **UI-P09:**
    - A single-session day shows its chain's palette colour.
    - A day with two sessions of the same chain shows Accent.
    - A hidden plan's day keeps its colour.
    - Days of both versions of a cloned plan share a colour that matches the home card.

  Verify: `npm test` passes for those files.
- [x] 3.4 Update R-PROG-2 and R-CMP-CALENDAR in `guidelines/SPEC-LLM-v2.md` (the single-session fill, the multi-session Accent; the date picker unchanged). Verify: the text matches the `progress-and-navigation` delta.

## 4. Home card colour mark

- [x] 4.1 Add the optional `markColor` prop to `src/components/summary-card.tsx` (design decision 6): a top-right circle hidden from accessibility, with the title padded so it never runs under the circle. Add `Size.planMark` to the theme. Pass `planColor(plan.colorSlot)` from `src/app/(tabs)/workouts/index.tsx`. Verify: `npx tsc --noEmit`.
- [x] 4.2 Add catalogue entries and tests:
  - **C-M11:** with `markColor`, the card renders a circle of that colour that is hidden from accessibility. Without it there's no circle. The accessible text is unchanged.
  - **UI-H** (next free id): home cards show circles in their chains' palette colours, matching the calendar.

  Verify: those tests pass.
- [x] 4.3 Update R-HOME-2 in `guidelines/SPEC-LLM-v2.md` with the colour circle. Verify: the text matches the `app-foundation` delta.

## 5. Verify

- [x] 5.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test` (`npm run test:coverage` for the thresholds), and report any failure. Verify: all of them pass.
- [x] 5.2 On the emulator, in light and dark themes, check that the 7 colours are distinct, that the white day numbers are readable, that today's ring is visible on a coloured day, and that the card circle doesn't crowd long titles. Verify: screenshots reviewed, with any palette tweak written back into design.md.
  - Done 2026-12-06 on the emulator, light and dark: the 7 colours on December 1-8 are distinct, the white day numbers readable, today's ring visible on a coloured day (dark in light mode, white in dark); a two-line title wraps clear of the card circle. No palette tweak: the values in design.md stand.
