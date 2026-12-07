# Tasks

## 1. Drawn track

- [x] 1.1 Add `Size.sliderTrack: 6` to `src/constants/theme.ts`. In `WeightSlider` (`src/components/tracking-set-row.tsx`), draw the full track and the filled part behind the native slider (design decisions 1-3), and set the native track tints to `transparent`. Verify: `npx tsc --noEmit`, `npm run lint` and TH-01 pass.
- [x] 1.2 Update C-S07 in `__tests__/components/tracking-set-row.test.tsx` and its catalogue entry: the drawn filled part is `Accent` while editable and `textSecondary` read-only (the native thumb keeps those tints, its track tints are transparent). Add a C-S entry: the track is 6 dp tall with pill ends, and the filled part's width matches `sliderXOf` for the minimum, the middle and the maximum of the range, and follows a drag. Verify: `npm test -- tracking-set-row` passes.
- [x] 1.3 Update R-CMP-SLIDER in `guidelines/SPEC-LLM-v2.md` (6 dp rounded track, filled part to the thumb). Verify: the text matches the `session-tracking` delta.

## 2. Verify

- [x] 2.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`; on the emulator (light and dark), screenshot an editable and a read-only set at the minimum, the middle and the maximum of the range. Verify: all three pass, and the fill ends under the thumb with no native hairline visible.
  - Done 2026-12-07: lint, typecheck and `npm test` (1499 tests) pass. On the emulator the track is a 6 dp pill; the fill ends under the thumb at the minimum (no fill), the middle and the maximum (full); a read-only set draws fill and thumb grey, in light and dark; no native hairline shows.
