# Design

## Context

- The three holds use `Pressable`'s `onLongPress`, which fires while the finger is still down. The handler changes state at once:
  - reset: the running hourglass badge is replaced by the idle Skip and Start buttons;
  - skip with 0 reps: the timer turns skipped and the card's `SetCarousel` slides to the next set, unmounting the item under the finger (only the shown item is mounted);
  - un-record: the finished badge is replaced by Skip and Start.
- So in every case the `Pressable` the finger is on is unmounted, or replaced by another element, in the middle of the gesture. The touch then ends on a view that no longer exists.
- Observed: the next gesture anywhere on the screen is swallowed, then everything works again. This matches a responder that was never released: React Native's responder system (and gesture-handler's root, which wraps the screen) still holds the unmounted view as the touch target and ignores, or consumes, the next touch while clearing it.
- Jest's test renderer has no native responder, so the bug can't be reproduced there; it shows on the emulator with `adb shell input swipe x y x y 700` followed by a tap.

## Goals / Non-Goals

**Goals:** no state change under a finger that is still down; the next press always works; the user still feels the hold register before letting go.

**Non-Goals:** changing the hold duration or the pulse (that's `faster-hold-stronger-haptics`); the plan-card and Resume-card long presses, which only open a dialog and unmount nothing.

## Decisions

1. **Reproduce first.** Before the fix, confirm the hypothesis on the emulator: hold Skip, then tap the next Skip, and read the database. Repeat with the reset. If the next press is still lost when the action is deferred to the release (a quick spike: wrap the handler in the release), the cause is elsewhere and this design is revisited before going on.
2. **Arm on long press, act on release.** The shared hold logic (in `HoldBadge`, and the Skip `IconButton`'s hold props) gets `onLongPress` → `armed = true` and pulse; `onPressOut` → if armed, clear and run the hold action. The state change, and the unmount it causes, happen once no touch is active. Alternatives:
   - Delay the action with a timeout after `onLongPress`. Rejected: the finger may still be down after any delay.
   - Keep the pressed element mounted until release (freeze the carousel and the badge). Rejected: three different render paths would each need a freeze, and the reset's badge must turn into buttons anyway.
3. **The pulse moves to the component, at recognition.** Only allowed holds reach a hold handler (the screen passes `onUndo` only where `canUndoAt`, Skip's hold only when it is enabled, the reset only while running), so pulsing when the hold is recognised keeps "no pulse on a refused hold". The hook handlers stop pulsing. A write that then fails alerts and reloads as before.
4. **Cancel commits.** `Pressable` calls `onPressOut` both when the finger lifts and when the press is cancelled (moved away, or a scroll takes over). Once the pulse has told the user the hold registered, both run the action. This matches Android's own long press, which acts at the threshold whatever the finger does next.
5. **Accessibility actions act at once**, as today: there is no finger down.

## Risks / Trade-offs

- [The hypothesis is wrong] → Decision 1 checks it before the fix is built.
- [The user lifts long after the pulse] → The action waits for them; nothing else changes on screen meanwhile.
- [A hold dragged into a scroll still acts] → Intended (decision 4); the pulse already announced it.
