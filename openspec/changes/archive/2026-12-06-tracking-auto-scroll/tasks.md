# Tasks

## 1. Spec source of truth

- [x] 1.1 Update `guidelines/SPEC-LLM-v2.md` per design D6:
  - R-TRK-15: slide to the set after the consumed one, whichever set is shown; for a ringing timer, on stop.
  - Add R-TRK-16 (auto-scroll): the focus target, the visible / centre / top / clamp rules, and on opening the first unfinished exercise.
  - Add R-TRK-17 (keyboard): the focused input sits a little above the keyboard, the scrollable area extends while it is open, and the footer may be covered.

  Verify by re-reading the rules against `specs/session-tracking/spec.md` and confirming that `guidelines/db_schema` needs no edit.

## 2. Pure helpers (D2, D3)

- [x] 2.1 Add `src/utils/tracking-scroll.ts` with `focusTarget(timers, e, j)`, `firstUnfinished(timers)` and `scrollOffsetFor(card, view, contentHeight)`. Add **U-36** in `__tests__/utils/tracking-scroll.test.ts` and the catalogue:
  - A non-last set gives its own exercise.
  - A last set gives the next exercise with an unconsumed timer, skipping finished ones.
  - With none later it gives the exercise itself, never an earlier one.
  - `firstUnfinished` gives the first unfinished exercise, or null when all are done.

  Add **U-37**:
  - A fully visible card gives null; at the exact edges it is visible.
  - A card below or above is centred.
  - A card taller than the view is top-aligned.
  - The result is clamped to 0 and to content minus view, and a content shorter than the view gives 0.

  Verify that `npm test -- tracking-scroll` passes.

## 3. Slide and focus requests in the hook (D1, D2)

- [x] 3.1 In `advanceTimers`, slide exercise `e` to `min(j + 1, last)` for the timer `j` that just became done or skipped, whatever set is shown. Rewrite UI-TT14's "viewing another set" test and its catalogue text: with set 1 running and set 3 shown, stopping set 1's alarm (or set 1 ending away) shows set 2. Verify that `npm test -- tracking-timers` passes.
- [x] 3.2 Expose `focusRequest { exercise, seq }` from `useTrackingSession`. Set it in `advanceTimers` with `focusTarget`, and in `load` with `firstUnfinished`. Ringing gives no request until stop. Cover this through the screen tests in 4.2. Verify with `npx tsc --noEmit`.

## 4. Keyboard-aware scroll view and auto-scroll on the screen (D4, D5)

- [x] 4.1 Run `npx expo install react-native-keyboard-controller`. Wrap the root layout in `KeyboardProvider`, inside `GestureHandlerRootView`. Add the library's Jest mock to `test/setup/after-env.ts`. Verify that `npx expo-doctor` reports no new issue and that `npm test` still passes.
- [x] 4.2 In `src/app/workouts/tracking/[planId].tsx`:
  - Use `KeyboardAwareScrollView` with a ref, `bottomOffset={Spacing.six}`, `scrollEventThrottle={16}`, `onScroll`, `onLayout` and `onContentSizeChange` stored in refs.
  - Wrap each card in a `View` with `onLayout`.
  - Add an effect on `focusRequest.seq` that applies `scrollOffsetFor` and calls `scrollTo({ y, animated: true })`. Keep it pending until the target card's layout is known.

  Add **UI-TT19** in `__tests__/screens/tracking-timers.test.tsx`, firing layout and scroll events and spying on the scroll view's `scrollTo`:
  - Skipping a set of a card scrolled half off screen scrolls it into the centre.
  - Skipping a set of a fully visible card does not scroll.
  - Skipping the last set of Bench, with Row finished, scrolls to Squat.
  - The last exercise's last set never scrolls back to an earlier unfinished one.
  - A ringing timer scrolls only when stopped.

  Add **UI-TT20**: resuming a session whose first unfinished exercise is below the view scrolls to it, and a fresh session with the first card visible does not scroll. Verify that `npm test -- tracking` passes.
- [x] 4.3 Add **C-K01**, or a screen test in tracking-values: the tracking screen renders a `KeyboardAwareScrollView` with `bottomOffset` equal to `Spacing.six` and `keyboardShouldPersistTaps="handled"`. Assert this through the mock's props. Add **DV-08** to the device checklist in the catalogue:
  - On Android and iOS, the typed weight field and the feedback field of the last card sit a little above the keyboard.
  - A growing multiline feedback field keeps its caret visible.
  - The extra space goes away when the keyboard closes.
  - The Complete footer may be covered.

  Verify that `npm test -- tracking` passes.

## 5. Device check

- [x] 5.1 Rebuild and install the development build (`npx expo run:android`, using `-s` for the target device as the project notes require). Walk DV-08 and the auto-scroll scenarios on the emulator: skip a set below the fold, the last set moving to the next unfinished exercise, the alarm stop, resume. Report what was seen, and any part that could not be checked.

## 6. Integration checks

- [x] 6.1 Run `npm run lint`, `npx tsc --noEmit`, `npm test` and `npm run test:coverage`. All must pass, including the catalogue, known-bugs, rule-coverage and theme-literals meta tests. Report any failure.
- [x] 6.2 Run `openspec validate tracking-auto-scroll --strict` and confirm it is valid.

## 7. A ringing timer shows its set and exercise (D1, D2)

- [x] 7.1 Update `guidelines/SPEC-LLM-v2.md` per design D6:
  - R-TRK-15: a ringing timer's block shows that set; stop or skip slides to the next set, whichever set was shown.
  - R-TRK-16: on ringing, bring the ringing exercise into view; on stop or skip, the existing target rule.
  - §3.6: drop the known limitation "a set whose alarm rings while the user views another set … shows no Stop button".

  Verify against `specs/session-tracking/spec.md`.
- [x] 7.2 In `finishExpired(false)` (`src/hooks/use-tracking-session.ts`), for each timer that just expired live, set its block's shown set to it and request focus on its exercise. Silent expiry (`finishExpired(true)`) and `advanceTimers` stay as they are. Verify with `npx tsc --noEmit`.
- [x] 7.3 Update the tests and their catalogue entries, then verify that `npm test -- tracking` passes:
  - **UI-TT14** "viewing another set": with set 3 shown and set 1 running, set 1 ringing slides the block to set 1 with its "Stop alarm" button visible; after Stop (and after volume-down) it shows set 2.
  - **UI-TT19** ringing case: with Bench scrolled away, Bench's last timer ringing scrolls to Bench; Stop then scrolls to Row.
  - Check the other UI-TT14 / UI-TT04 tests that assumed the block stays put while ringing.

## 8. Text fields above the keyboard on every screen (D7)

- [x] 8.1 Update `guidelines/SPEC-LLM-v2.md` per design D6:
  - Generalise R-TRK-17 into an app-wide rule under §3 Mechanisms covering tracking, Create, Edit and Replay Edit mode, and point R-TRK-17 to it.
  - In the catalogue, widen DV-08 to Create, Edit and Replay, plus a reorder drag and a Replay/Graphs swipe.

  Verify against `specs/app-foundation/spec.md`.
- [x] 8.2 Add `src/components/keyboard-scroll-view.tsx` (D7). Switch the tracking screen to it, keeping its ref and handlers. Point UI-T13 at the shared component, with the same assertions. Verify that `npm test -- tracking` passes.
- [x] 8.3 Use it in `src/components/plan-form.tsx`. Add **UI-C09** (`create.test.tsx`) and **UI-E09** (`edit.test.tsx`): the form scrolls in the keyboard-aware view with `bottomOffset` `Spacing.six` and `keyboardShouldPersistTaps="handled"`. Verify that `npm test -- create edit plan-form` passes; the reorder tests (UI-C04, C-F) must stay green.
- [x] 8.4 Use it in `src/components/replay-view.tsx`. Add **UI-SD28**: the Replay tab scrolls in the keyboard-aware view with the same props, and Edit and Save still work. Verify that `npm test -- replay-view session-detail swipe-pager` passes; UI-SD03 and C-M01 must stay green.
- [x] 8.5 Rebuild the development build if needed and walk the scenarios on the emulator, using `-s` as the project notes require:
  - The ringing alarm with another set shown and the card scrolled away.
  - Create plan: the last row's rest field and a multi-line tips field.
  - Edit plan: a field of the last row.
  - A reorder drag.
  - Replay Edit: the last feedback field.
  - Swiping between Replay and Graphs.

  Report what was seen, and anything that could not be checked (iOS).

## 9. Integration checks

- [x] 9.1 Run `npm run lint`, `npx tsc --noEmit`, `npm test` and `npm run test:coverage`. All must pass, including the catalogue, known-bugs, rule-coverage and theme-literals meta tests. Report any failure.
- [x] 9.2 Run `openspec validate tracking-auto-scroll --strict` and confirm it is valid.

## 10. The next exercise opens on its first open set (D2)

- [x] 10.1 Update R-TRK-16 in `guidelines/SPEC-LLM-v2.md`: when the screen moves to a different exercise after a last set is stopped or skipped, that exercise's card slides to its first set with an unconsumed timer, whichever set it showed. Verify against `specs/session-tracking/spec.md`.
- [x] 10.2 In `advanceTimers` (`src/hooks/use-tracking-session.ts`), when `focusTarget` gives an exercise `k` other than `e`, set `shown[k] = firstOpenSet(next[k])` in the same update. Verify with `npx tsc --noEmit`.
- [x] 10.3 Add **UI-TT21** in `__tests__/screens/tracking-scroll.test.tsx`, with its catalogue entry. Setup: Row's set 1 is skipped and its block is stepped to set 3. Two cases:
  - Bench's last timer rings and is stopped: Row shows "Set 2 / 3" and is scrolled into view.
  - Bench's last timer is skipped: the same.

  Verify that `npm test -- tracking` passes.
- [x] 10.4 Run `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run test:coverage` and `openspec validate tracking-auto-scroll --strict`. All must pass; report any failure.
