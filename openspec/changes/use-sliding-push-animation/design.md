# Design

## Context

Neither stack sets `animation`, so react-native-screens 4.30 applies its Android 13+ default (`res/v33/anim-v33/rns_default_*`): a 10% translate over 450 ms with `fast_out_extra_slow_in`, and a fade from 50 ms to 133 ms.

## Goals / Non-Goals

**Goals:** one push animation for all pushed screens.

**Non-Goals:** the tab switch, dialogs and the Replay/Graphs pager; reducing the work done during a transition (changes 2 to 4).

## Decisions

- **`animation: "ios_from_right"`** (chosen by the user) in the `screenOptions` of the root stack and the Progress stack. Full-width translate, `config_shortAnimTime` (about 200 ms), `accelerate_decelerate`.
  - `slide_from_right`: same movement at about 400 ms; rejected as slower.
  - A custom duration or curve: Android's native stack offers none (`animationDuration` is iOS only). A JavaScript stack would, at the cost of moving the animation off the native side.
- **iOS needs no branch:** `ios_from_right` resolves to the default push there.
- **The Workouts stack gets the same options** (changed while applying; the plan left it alone as it has a single screen and never pushes). All three stacks share one `stackScreenOptions` constant next to `renderAppBar`, so a future push there cannot fall back to the default, and the test can check every stack screen.

## Risks / Trade-offs

- [A faster transition leaves less time to hide screen building] → measured before and after; changes 2 to 4 reduce the work.
- [Curve and duration are only judged on a device] → the user confirms on the phone.
