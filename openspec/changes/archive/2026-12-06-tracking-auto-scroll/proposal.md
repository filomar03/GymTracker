# Proposal

## Why

On the tracking screen, the set to act on next can be out of view. Three cases cause this:

- A rest timer runs out while the user is looking at another set or has scrolled away. Its alarm rings, but the Stop button is not on screen.
- The last set of an exercise is done, and the next exercise sits below the fold.
- The user scrolled away while resting.

Opening an input has the same problem, and not only on the tracking screen. On Expo 58 Android is edge-to-edge, so the window no longer resizes for the keyboard. Fields lower on a screen end up behind it:

- On the tracking screen: the typed weight field and the feedback field of a lower card.
- On Create and Edit plan: an exercise's name, tips, sets, reps, rest and step fields.
- In the session Replay's Edit mode: the reps, weight and feedback fields.

The user should never have to hunt for the alarm or the active exercise, or type into a field they can't see.

## What Changes

- **A ringing timer shows its set.** When a set's timer reaches zero and rings, its block slides to that set, even if the user stepped to a different set meanwhile, and the screen brings that exercise into view. The ringing set's Stop button is then always visible.
- **Stopping moves on.** When the alarm stops (the Stop button, volume-down, the app leaving the foreground, or the screen being left), the block slides to the next set. On the last set it shows that last set.
- **Skipping moves on at once.** A skipped timer slides its block to the next set straight away, whichever set was shown. A timer that ended while the screen was away finishes silently, and the opening scroll handles it.
- This drops the "viewing another set" exception (R-TRK-15) and the known limitation about a ringing set whose Stop button is not shown.
- **The screen scrolls to the exercise to work on.**
  - When a timer rings: its own exercise.
  - When a timer is stopped or skipped, and the set was not the exercise's last: that exercise.
  - When it was the last set: the **next exercise in plan order that still has at least one unconsumed timer**. When no later exercise has one, the exercise itself. The search does not wrap back to earlier exercises.
  - When the screen moves to another exercise this way, that exercise's block also slides to **its first set with an unconsumed timer**, whichever set it was showing.
- **How the scroll moves:**
  - When the target card is already fully on screen, nothing moves.
  - Otherwise the view scrolls, animated, to centre the card.
  - A card taller than the visible area is aligned to its top.
  - The scroll is clamped to the content.
- **Opening or resuming the tracking screen** scrolls the same way to the first exercise in plan order with an unconsumed timer. Nothing moves when every exercise is done, or when that exercise is already on screen.
- **Every text field stays above the keyboard, app-wide.**
  - This covers the tracking screen, Create plan, Edit plan, and the session Replay in Edit mode, including the in-progress session opened from the Resume card.
  - When a field gains focus, the screen scrolls so that the field, or the caret of a multiline field, sits a little above the keyboard. Near the screen's middle is fine.
  - This also works for fields at the end of the content, which is too short to scroll that far: while the keyboard is open, the scrollable area is extended by the keyboard's height.
  - Sticky footers (Complete workout, Save) stay put and may be covered by the keyboard while typing.
  - Every scrolling screen with text fields uses one shared keyboard-aware scroll view, so they all behave alike and new fields get it for free.
- **Implementation choice:** this uses `react-native-keyboard-controller` (`KeyboardAwareScrollView`, with `KeyboardProvider` at the root). Expo's keyboard guide recommends it for scrollable forms, and it already follows the caret of a growing multiline field. It is a native module, so a new development build is needed. The app already depends on one for its local `volume-key` module.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `session-tracking`:
  - "Block advances when a set's timer is over" changes: a ringing timer's block shows its set, and stop or skip slides on whichever set was shown.
  - New requirements: the screen brings the exercise to work on into view (on ringing, after a consumed timer, and on opening).
- `app-foundation`: new app-wide requirement: focused text fields stay above the keyboard on every screen that has them.

## Impact

- **Spec:** `guidelines/SPEC-LLM-v2.md`:
  - R-TRK-15 changes (the slide rule, including ringing).
  - R-TRK-16 is added (auto-scroll).
  - The keyboard rule becomes app-wide, generalising R-TRK-17.
  - The §3.6 known limitation about the hidden Stop button is removed.
  - `guidelines/db_schema` does not change, because no data changes.
- **Dependencies:** add `react-native-keyboard-controller` with `npx expo install`. Its peer `react-native-reanimated` is already present. A development build has to be rebuilt; Expo Go does not include the module.
- **Code:**
  - `src/app/_layout.tsx`: `KeyboardProvider`.
  - A new shared `src/components/keyboard-scroll-view.tsx`.
  - `src/app/workouts/tracking/[planId].tsx`: scroll ref, card layouts, the viewport and the scroll offset.
  - `src/components/plan-form.tsx` (Create and Edit) and `src/components/replay-view.tsx`: the shared scroll view.
  - `src/hooks/use-tracking-session.ts`: the ringing and stop slides, plus a "focus exercise" signal on ringing, on consumption and on load.
  - A small pure helper for the scroll target and the offset in `src/utils/`.
- **Tests:**
  - The UI-TT14 "viewing another set" case flips.
  - New unit tests for target choice and offset.
  - New screen tests drive layout and scroll events, including the ringing case.
  - Create, Edit and Replay get keyboard-aware view checks.
  - The plan form's reorder tests and the session pager's swipe tests stay green.
  - The library's Jest mock goes in the test setup.
- **Risks:**
  - Whether `KeyboardAwareScrollView` forwards a ref that exposes `scrollTo`. This is checked: it does. The fallback would have been `KeyboardAvoidingView` (padding) around a plain `ScrollView`, plus our own scroll-to-focused-input logic.
  - The library's Reanimated scroll view could interfere with the plan form's drag-to-reorder, or with the session pager's horizontal swipe. Both are re-checked.
