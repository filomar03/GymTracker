# Proposal

## Order

This is change **1 of 4** on screen-transition smoothness. Apply and archive them in this order:

1. `use-sliding-push-animation`: change the push animation **(this change)**
2. `defer-graphs-tab-build`: build the Graphs tab late
3. `load-screens-before-first-frame`: load data before the first frame
4. `add-tracking-placeholder`: light placeholder on the tracking screen

## Why

On the phone (Android 16, release build) a pushed screen moves only 10% of its width over 450 ms on a strongly front-loaded curve, fading in at the start. It reads as a lingering ease-out, and it does not match the full-width tab slide.

## What Changes

- On Android, every pushed screen **slides in across the full width** (about 200 ms, easing in and out) and slides back out on Back, using the stack's `ios_from_right` animation.
- iOS keeps its platform push, which already is a full-width slide.
- Before changing anything, record the phone's frame timings for the current transitions, so changes 2 to 4 can be compared against them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `app-foundation`: new requirement for how pushed screens move.

## Impact

- `src/app/_layout.tsx` and `src/app/(tabs)/progress/_layout.tsx` (stack `screenOptions`).
- The comment in `src/app/(tabs)/_layout.tsx`, which claims the tab slide matches the stack push.
- Tests and test catalogue; `guidelines/SPEC-LLM-v2.md` (navigation rules).
