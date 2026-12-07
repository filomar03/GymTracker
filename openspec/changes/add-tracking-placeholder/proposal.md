# Proposal

## Order

This is change **4 of 4** on screen-transition smoothness. Apply and archive them in this order:

1. `use-sliding-push-animation`: change the push animation
2. `defer-graphs-tab-build`: build the Graphs tab late
3. `load-screens-before-first-frame`: load data before the first frame
4. `add-tracking-placeholder`: light placeholder on the tracking screen **(this change)**

## Why

The tracking screen has the most to build (a card with timer and slider per exercise). After change 3 that work sits between the tap and the slide; if it is still slow or choppy on the phone, it should wait until the screen has arrived.

## What Changes

- **Only if changes 1 to 3 leave tracking slow or choppy on the phone**; otherwise drop this change.
- The tracking screen slides in with its header and "Complete workout" button, and a plain placeholder block per exercise; the real exercise cards replace the blocks once it has arrived.
- Scrolling to the current exercise happens when the cards appear.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `session-tracking`: new requirement for the placeholder.

## Impact

- `src/app/workouts/tracking/[planId].tsx`; `src/constants/theme.ts` (placeholder size). Reuses the hook of change 2 and the loading of change 3.
- Tracking tests and test catalogue.
