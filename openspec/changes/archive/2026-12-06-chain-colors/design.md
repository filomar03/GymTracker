# Design

## Context

- **Plan versions and chains:**
  - `WorkoutPlan(id, parent_id unique, hidden, …)`. A root is a plan with `parent_id IS NULL`.
  - Modify-as-clone inserts a child with a new id from the same id sequence, so root ids have gaps.
  - Deleting a tracked plan hides it, and its rows stay. A never-tracked plan is hard-deleted (R-PLAN-DEFERRED), and only then can a root row disappear.
  - `getChainIds(planId)` (`src/services/chain.ts`) climbs to the root with a recursive CTE.
- **Calendar:**
  - `progress/index.tsx` calls `getSessionDays(year, month)` and gets `string[]` of local days. It passes them as a `Set` to `MonthCalendar`, which fills highlighted days with `Accent` and labels them in `OnAccent` white.
  - `date-picker-dialog.tsx` also uses `MonthCalendar` (its `selected` day).
- **Home:**
  - `workouts/index.tsx` renders `SummaryCard` (title and detail lines) per `PlanCard` from `getActivePlans()`.
  - `SummaryCard` is also used by the day screen.

## Goals / Non-Goals

**Goals:**
- A stable, never-stored chain colour slot from the services, and the UI mapping slot → palette colour.
- Single-session calendar days in their chain colour, and a matching circle on home cards.

**Non-Goals:**
- Storing colours, letting the user pick them, or a palette larger than 7.
- Colouring the day screen cards, the Resume card, session detail or graphs.
- Changing which days are highlighted, or what tapping them does (R-PROG-2).

## Decisions

1. **Slot = rank of the root among all roots, in the service layer.** In `chain.ts`, add `chainColorSlots(): Map<number, number>`, which maps every plan id to its chain's slot in one query:
   ```sql
   WITH RECURSIVE roots AS (
     SELECT id, ROW_NUMBER() OVER (ORDER BY id) - 1 AS slot
     FROM WorkoutPlan WHERE parent_id IS NULL),
   members(id, slot) AS (
     SELECT id, slot FROM roots
     UNION ALL
     SELECT p.id, m.slot FROM WorkoutPlan p JOIN members m ON p.parent_id = m.id)
   SELECT id, slot FROM members
   ```
   The query walks down from each root, so a corrupt cycle (no root) gets no slot, matching `getChainIds`, and its callers treat a missing slot as Accent. The service returns the raw slot, never a colour. The `mod 7` and the hex values belong to the theme (R-LAYER-1: the service gives screen-ready data, and colour is presentation). Alternative: `rootId mod 7`. Rejected because the id gaps that clones leave make collisions arbitrary.
2. **`PlanCard.colorSlot: number`.** `getActivePlans` reads `chainColorSlots()` once and sets each card's slot. Every active plan has a root, unless the chain is corrupt. That case falls back to slot 0 with a doc comment; R-INV guarantees it doesn't happen.
3. **`getCalendarDays(year, month): CalendarDay[]` in `tracking.ts`.** `CalendarDay` is `{ date, sessions, colorSlot? }`. It uses the same validation and month range as `getSessionDays`, selects `started_at, workout_id` of the completed sessions in range, and groups by `localDateKey` (the day is local, so the grouping can't happen in SQL). Each day gets its count, and `colorSlot` when the count is 1, looked up in `chainColorSlots()`. `getSessionDays` stays, since tests and other callers use it. It could later be built on the new read, but that's out of scope.
4. **The palette in `src/constants/theme.ts`.** `PlanPalette` holds 7 hex values, the same in light and dark themes (like `Accent`), all with ≥ 3:1 contrast against the white `OnAccent` label and clearly apart from `Accent` `#3c87f7` and from each other. No yellow, no light tints. The starting set:

   | Name | Hex |
   |---|---|
   | red | `#d93f3f` |
   | orange | `#d9590b` |
   | green | `#2b9a66` |
   | teal | `#0e8a82` |
   | purple | `#8e4ec6` |
   | pink | `#c93a8e` |
   | brown | `#9a6a3a` |

   A test checks the contrast (WCAG ratio ≥ 3 against `#ffffff`) and the pairwise distance from `Accent` and between entries (a minimum RGB or ΔE distance), so a future tweak can't break either. `src/utils/plan-color.ts` exports `planColor(slot) = PlanPalette[((slot % 7) + 7) % 7]`.
5. **`MonthCalendar` gets an optional `dayColors?: Map<string, string>`.** A highlighted day uses `dayColors.get(date) ?? Accent` as its fill. `highlighted` and `selected` are unchanged, and the date picker passes nothing. Progress builds `highlighted` from all `CalendarDay`s and `dayColors` from those with a `colorSlot`. The today ring is unchanged: `theme.text` on a highlighted day already contrasts with any fill.
6. **`SummaryCard` gets an optional `markColor?: string`.** When it's set, a circle of `Size.planMark` (about 10 dp) is absolutely positioned at the card's top-right inner corner (`Spacing.three` inset), with `accessible={false}` and `importantForAccessibility="no-hide-descendants"`. The title gets right padding so long titles never run under it. Home passes `planColor(plan.colorSlot)`, and the day screen passes nothing.
7. **Spec text in `guidelines/SPEC-LLM-v2.md`:**
   - A new R-PLAN-COLOR in §1: the slot rule, the never-stored rule, and the stability on clones.
   - R-HOME-2: the colour circle.
   - R-PROG-2 / R-CMP-CALENDAR: the single-session fill and the multi-session Accent.

## Risks / Trade-offs

- [Hidden chains use slots] Deleted, tracked chains keep their slot, so two active plans can share a colour (slots 0 and 7) even with 7 or fewer active plans. → This is the price of "past days keep their colour" and of never storing colours. The user chose it.
- [Shift on hard delete] Deleting a never-tracked root plan shifts the slots of later chains by one. → It's rare, and it only affects colours, never data.
- [Colour vision] 7 colours can't all be told apart under every colour-vision deficiency. → The colour is a convenience. Titles, and tapping a day, stay the authoritative way to identify a plan.
- [Query cost] `chainColorSlots()` scans every plan once per home or calendar read. → The tables are tiny, and it's one query.
