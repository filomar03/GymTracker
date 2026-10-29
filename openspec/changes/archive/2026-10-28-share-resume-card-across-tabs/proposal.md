# Proposal

## Why

The Resume card is currently rendered separately by the Workouts home and the Progress calendar. When the user switches tabs, each screen's own card slides away with its scene, so the card appears to move and re-enter instead of staying put. It should behave like the tab bar: one shared element that stays still while the tab content transitions.

## What Changes

- Render the Resume card once, in the tabs layout, directly above the tab bar, so it does not take part in the tab-switch slide.
- Remove the per-screen `ResumeFooter` from the Workouts home and the Progress calendar.
- Hide the card on nested screens of a tab (the Progress day screen); it shows only on the two tab root screens.
- Move the in-progress session state to a shared source owned by the tabs layout, so the card and both tab screens read the same value and the screens can refresh it after Complete/Discard.
- Update `SPEC-LLM.md` (R-HOME-8, R-PROG-3) and `SPEC.md` to state the card is a shared, stationary element.

No change to the card's look, tap/hold behaviour, or the in-progress dialog.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `progress-and-navigation`: the Resume card is a single shared element above the tab bar, visible on the tab root screens only and unaffected by tab-switch transitions.

## Impact

- `src/app/(tabs)/_layout.tsx` (custom tab bar wrapper rendering the card), `src/app/(tabs)/workouts/index.tsx`, `src/app/(tabs)/progress/index.tsx`, `src/components/resume-card.tsx`, `src/hooks/use-in-progress-session.ts`.
- `guidelines/SPEC-LLM.md`, `guidelines/SPEC.md`.
- No services, schema, or dependency changes.
