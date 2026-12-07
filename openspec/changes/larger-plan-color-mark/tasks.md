# Tasks

## 1. Larger mark, a little left

- [x] 1.1 Set `Size.planMark` to 16 in `src/constants/theme.ts`; in `src/components/summary-card.tsx` set the mark's `right` to `Spacing.four` and the title's right padding so its clearance stays 8 dp (design decision 2). Verify: `npx tsc --noEmit` and TH-01 pass.
- [x] 1.2 Extend C-M11 (`__tests__/components/presentational.test.tsx`) and its catalogue entry: with `markColor` the circle is 16 × 16 at `right` 24, and the title's right padding leaves 8 dp of clearance. Verify: `npm test -- presentational` passes.
- [x] 1.3 Update R-HOME-2 in `guidelines/SPEC-LLM-v2.md` (16 dp circle, 24 dp from the right edge). Verify: the text matches the `app-foundation` delta.

## 2. Verify

- [x] 2.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`; on the emulator (light and dark) check the home cards, including a two-line title, from a screenshot. Verify: all three pass and the screenshot shows the circle clear of the title.
  - Done 2026-12-07: lint, typecheck and `npm test` (1498 tests) pass. On the emulator, light and dark, the 16 dp circle sits 24 dp in from the card's edge, centred on the title's first line; a two-line title ("Legs and lower back accessory day with calves") wraps clear of it.
