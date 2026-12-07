# Design

## Context

- The three holds use `Pressable`'s `onLongPress` through `useReleaseHold`, which only pulses at the threshold and acts on `onPressOut`.
- The deferral exists because acting under the finger unmounts or replaces the pressed element, and the next press was then lost (`2026-12-07-fix-press-after-hold`, DV-12). The likely cause is that React Native's JS responder stays on the removed view, since its touch end never arrives.
- `react-native-gesture-handler` 3.3 already drives the weight slider. On Android, when one of its handlers activates it first cancels the JS responder through the root view (`cancelsJSResponder`, on by default), then reports the activation (read in `GestureHandlerOrchestrator.kt`; not yet run here).

## Goals / Non-Goals

**Goals:** act at the threshold; no JS responder left behind; the same movement tolerance as today.

**Non-Goals:** the hold duration and pulse; taps; card long presses elsewhere (they unmount nothing).

## Decisions

1. **Recognise the hold with a gesture-handler long press around the existing `Pressable`.** `minDuration: RESET_HOLD_MS`, `maxDistance: 10`, run on JS; on activation `holdPulse()` then the action. The activation cancels the `Pressable`'s touch while it is still mounted, so no tap fires and the following state change is safe. Alternatives:
   - Keep the pressed element mounted until release. Rejected: three render paths would each need freezing, and the badge must turn into buttons.
   - Act in `onLongPress` after a delay. Rejected: the finger may still be down.
   - Gesture-handler's `Pressable`. Rejected: it changes how every tap on these controls behaves and is tested, for a need that is only about the hold.
2. **The `Pressable` keeps taps and accessibility, and loses `onLongPress`.** Accessibility actions call the handler directly, as today.
3. **The detector stays mounted while a control's hold comes and goes.** The hourglass badge is one element from running to ringing so it keeps turning; the gesture is turned off with `enabled`, never by removing the detector. `IconButton` wraps only when it is given a hold, which does not change over a button's life; `disabled` maps to `enabled`.
4. **The gesture gets the same `hitSlop` as Skip's `Pressable` (8),** so a hold that starts just outside the icon still counts.
5. **Spike before the rest.** Convert one hold (the reset) and check on the emulator that it acts under a held finger and that the next press works. If the press is lost, stop: this design is wrong.

## Risks / Trade-offs

- [The JS cancel does not prevent the lost press] → Decision 5; the current release-based behaviour stays.
- [Jest has no native responder or recogniser] → Jest tests drive the gesture's callbacks; timing, movement tolerance and the next press are device checks.
- [iOS cancels JS touches by a different path] → Not checked here (no iOS device or build); noted in the device checklist.
