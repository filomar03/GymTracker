# Proposal

## Order

This is change **2 of 4** on screen-transition smoothness. Apply and archive them in this order:

1. `use-sliding-push-animation`: change the push animation
2. `defer-graphs-tab-build`: build the Graphs tab late **(this change)**
3. `load-screens-before-first-frame`: load data before the first frame
4. `add-tracking-placeholder`: light placeholder on the tracking screen

## Why

Opening a session builds the Replay page and also the hidden Graphs page (a few database reads and an SVG chart per exercise) while the push animation is running, even if Graphs is never opened. This is the likely cause of the stutter on that screen; it has not been measured separately.

## What Changes

- The Graphs page of a session is **built after the screen has finished sliding in**, or at once if the user selects the Graphs tab before that.
- Once built it stays built, as today. What it shows, its defaults and its behaviour do not change.
- Adds a small shared "the transition is over" hook, which change 4 reuses.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `progress-and-navigation`: new requirement for when the Graphs view is built.

## Impact

- New hook in `src/hooks/`; `src/app/progress/session/[sessionId].tsx`.
- Session screen tests and test catalogue.
