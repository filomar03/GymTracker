# Tasks

## 1. Service

- [ ] 1.1 Add `colorSlot: number` to `SessionSummary` in `src/services/types.ts` and fill it in `getDaySessions` (`src/services/tracking.ts`) from `s.workout_id` via `chainColorSlots()`, falling back to 0 on a corrupt chain. Verify: a service test shows two sessions of different chains get different slots, an archived version's session carries its chain's slot, and a corrupt chain gives 0; update the test catalogue entry.

## 2. Day screen

- [ ] 2.1 Pass `markColor={planColor(session.colorSlot)}` to `SummaryCard` in `src/app/(tabs)/progress/day/[date].tsx`. Verify: in `__tests__/screens/day.test.tsx`, each card renders a `summary-card-mark` with the colour of its chain's slot, and tap and hold still work; add the catalogue entry.
- [ ] 2.2 Run `npm run lint`, `npx tsc --noEmit` and `npm test`, and check the day screen on the emulator (two sessions of different plans show different circles, matching their home cards). Verify: all pass and the circle is not announced by a screen reader.

## 3. Specs

- [ ] 3.1 Sync the delta into `openspec/specs/progress-and-navigation/spec.md` and note the change in `guidelines/SPEC-LLM-v2.md` where it describes the day screen cards. Verify: `openspec validate add-day-session-colour-mark` passes.
