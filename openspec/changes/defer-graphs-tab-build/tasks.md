# Tasks

## 1. Transition hook

- [x] 1.1 Add `useAfterTransition()` in `src/hooks/` (design: event, fallback, one-way) with a catalogue entry and test covering the event, the closing event being ignored, the fallback and unmount before either. Verify: the new test and `npm test -- catalogue` pass. *(C-M12, `__tests__/components/after-transition.test.tsx`: the stack's `onAppear`/`onDisappear` on the screen's `RNSScreen` are what emit `transitionEnd`.)*

## 2. Session screen

- [x] 2.1 In `src/app/progress/session/[sessionId].tsx`, render `GraphsView` only once the hook is true or the Graphs tab has been selected, keeping it mounted afterwards. The in-progress message page is unchanged. Add UI-SD entries and tests: no graphs right after opening, graphs after the fallback, graphs at once on an early tab press. Verify: `npm test -- session` passes, including UI-SD03, UI-SD05 and UI-SD25 unchanged. *(UI-SD29 for the push end and the fallback, UI-SD30 for the early tab press.)*
- [x] 2.2 Add the rule to the session section of `guidelines/SPEC-LLM-v2.md`. Verify: it matches the spec delta.

## 3. Verify

- [x] 3.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`. Verify: all pass.
- [ ] 3.2 *(Deferred, 2026-12-07: no phone attached; DV-15.)* On the phone (release build), open a session from the calendar, swipe to Graphs, and re-measure the open as in change 1's `baseline.md`. Verify: graphs show with no empty page, and the numbers are recorded in a DV entry.
