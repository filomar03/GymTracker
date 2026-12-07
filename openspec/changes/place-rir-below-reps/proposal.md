# Proposal

## Why

On the tracking screen the "RIR <n>" label sits to the right of the "+" button, away from the number it qualifies, and it pushes the reps controls off centre.

## What Changes

- "RIR <n>" moves from the right of the "+" button to directly below the "<n> reps" text, centred on it, between the "−" and "+" buttons.
- The reps controls are then centred in the card.
- Unchanged: the label's text and style, that it shows on open and completed sets, and that it is display-only.
- Assumption: the "−" and "+" buttons are vertically centred on the two lines together (reps and RIR), rather than on the reps line alone, so the card grows very little.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `session-tracking`: "The shown set shows the RIR target" now places the label directly below the reps number instead of next to the reps control.

## Impact

- `src/components/tracking-set-row.tsx`: layout and comments only.
- `__tests__/components/tracking-set-row.test.tsx` (C-S10) and its entry in `guidelines/test catalog`.
- `guidelines/SPEC-LLM-v2.md`: the tracking screen's RIR wording.
- No data, service, dependency or native changes.
