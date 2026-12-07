# Design

## Context

- `SummaryCard` (`src/components/summary-card.tsx`) draws the mark absolutely: `width`/`height` `Size.planMark` (10), `right: Spacing.three` (16, the card padding), `top` centring it on the title's first line (`Type.subheading.lineHeight` 24). The title gets `paddingRight: Size.planMark + Spacing.two` when a mark is shown.

## Goals / Non-Goals

**Goals:** a mark readable at a glance, set a little in from the corner.

**Non-Goals:** a different shape (a stripe or a tinted card), or colouring other screens.

## Decisions

1. **16 dp.** Clearly visible next to an 18 sp title without competing with it. It still fits inside the title's 24 dp line, so the centring formula keeps working. Alternatives: 12 dp (too close to today), 20 dp (as heavy as the text).
2. **Right inset `Spacing.four` (24 dp).** "A little more left" than the 16 dp padding, using an existing spacing token. The title's right padding becomes `Size.planMark + Spacing.four - Spacing.three + Spacing.two`, so its clearance from the mark stays 8 dp.
3. Values are starting points; the emulator and phone check confirms them (task 2.1).

## Risks / Trade-offs

- [Long titles wrap a little earlier] → The clearance grows by 14 dp; a two-line title stays readable, as checked for chain-colors.
