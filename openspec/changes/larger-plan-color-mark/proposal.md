# Proposal

## Why

On the phone the colour circle of a home plan card is too small to read at a glance (10 dp), and it sits tight against the card's right edge, 16 dp in, where it looks squeezed into the corner. It is the link between a card and its calendar days, so it should be easy to see.

## What Changes

- The colour circle on each home plan card grows from 10 dp to **16 dp** across.
- It moves **a little left**: 24 dp from the card's right edge instead of 16 dp, still vertically centred on the title's first line.
- The title keeps its clearance: it stops short of the larger circle, so a long title never runs under it.
- Nothing else changes: same colour rule, still decorative and silent for screen readers, the same tap and hold.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `app-foundation`: "Plan cards show their colour mark" states the circle's size and its distance from the corner.

## Impact

- `src/constants/theme.ts` (`Size.planMark` 10 → 16) and `src/components/summary-card.tsx` (the right inset and the title's right padding).
- Tests: C-M11 (`__tests__/components/presentational.test.tsx`) and its catalogue entry.
- Docs: R-HOME-2 in `guidelines/SPEC-LLM-v2.md`.
