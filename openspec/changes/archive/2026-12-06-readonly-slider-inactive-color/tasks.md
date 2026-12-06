# Tasks

## 1. Inactive slider colours

- [x] 1.1 In `src/components/tracking-set-row.tsx`, set `WeightSlider`'s `thumbTintColor` and `minimumTrackTintColor` to `trackColor` (the secondary text colour) when `disabled`, and to `Accent` otherwise (design decision 1). Update the component's doc comment. Verify: `npx tsc --noEmit` and `npm run lint`.
- [x] 1.2 Extend C-S07 in `guidelines/test catalog` ("…and its slider's thumb and filled track use the secondary text colour, Accent while editable") and its two tests in `__tests__/components/tracking-set-row.test.tsx`. The read-only row's slider has `thumbTintColor` and `minimumTrackTintColor` equal to the theme's `textSecondary`, the editable row's equal to `Accent`, and re-rendering the same row from editable to read-only switches them. Verify: `npm test -- tracking-set-row` passes.
- [x] 1.3 Update R-CMP-SLIDER in `guidelines/SPEC-LLM-v2.md` (design decision 2). Verify: the text matches the `session-tracking` delta.

## 2. Verify

- [x] 2.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`, and report any failure. Verify: all three pass.
- [x] 2.2 On the emulator (light and dark themes), skip a set while it's shown and step back to it: its thumb and filled track are grey at the same size and position, and an open set's slider is blue. Verify: a screenshot reviewed.
