# Proposal

## Order

This is change **3 of 4** on screen-transition smoothness. Apply and archive them in this order:

1. `use-sliding-push-animation`: change the push animation
2. `defer-graphs-tab-build`: build the Graphs tab late
3. `load-screens-before-first-frame`: load data before the first frame **(this change)**
4. `add-tracking-placeholder`: light placeholder on the tracking screen

## Why

The session, plan view and tracking screens render nothing until they are focused, then load and fill in. The screen therefore slides in blank and its content appears partway through the animation.

## What Changes

- The session, plan view and tracking screens **load their data before their first frame**, so they slide in already filled.
- Reloading when the user returns to them stays as it is. Errors and "not found" messages stay as they are.
- Opening a screen still reads the data once, not twice.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `app-foundation`: new requirement that pushed screens are not blank while they slide in.

## Impact

- New hook in `src/hooks/`; `src/app/progress/session/[sessionId].tsx`, `src/app/workouts/view/[planId].tsx`, `src/hooks/use-tracking-session.ts`.
- Screen tests and test catalogue.
- Not touched: Edit plan (already loads before its first frame), Create (nothing to load), the day screen (it may forward to another screen while loading) and the two tab screens (not pushed).
