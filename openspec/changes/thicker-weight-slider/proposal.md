# Proposal

## Why

On the phone the weight slider's track is a hairline, Android's default of about 2 dp. Next to the enlarged 32 dp thumb it is hard to see how far along the range the weight is, and the filled part, which shows the weight at a glance, barely reads.

## What Changes

- The weight slider's track becomes **6 dp thick with rounded ends**. The filled part (from the start to the thumb) is in the accent colour, the rest in a faint track colour, as today.
- The read-only look is kept: on a completed set the filled part and the thumb are in the secondary text colour.
- The thumb's size, its position for a weight, the touch area and the drag behaviour don't change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `session-tracking`: a new requirement sets the weight slider's track thickness.

## Impact

- `src/components/tracking-set-row.tsx` (`WeightSlider`): a track drawn by the app under the native thumb, the native track made transparent. `src/constants/theme.ts`: a `Size.sliderTrack` token.
- Tests: C-S07 (the colours now sit on the drawn track), a new C-S entry; catalogue entries.
- Docs: R-CMP-SLIDER in `guidelines/SPEC-LLM-v2.md`.
