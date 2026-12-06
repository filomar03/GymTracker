# Tasks

## 1. Prerequisites

- [x] 1.1 Check whether `remove-finished-set-on-hold` is archived (`openspec list --json`; design decision 5). If it is, copy "Feedback field behavior" again from `openspec/specs/session-tracking/spec.md` into this delta, and re-apply only this change's edit: the edit-end sentence and the five scenarios that decision 5 lists. If it isn't, change nothing; task 3.3 checks again before archiving. Verify: `openspec validate commit-feedback-on-edit-end --strict` passes. If the other change is archived, also check that the delta's block contains "Un-recording unlocks the feedback".

## 2. Save on Enter and on keyboard close

- [x] 2.1 In `src/components/tracking-exercise.tsx`, give the feedback `FilledInput` `submitBehavior="blurAndSubmit"` and `returnKeyType="done"`, keeping `multiline` (design decision 1). Verify: `npx tsc --noEmit`.
- [x] 2.2 In the same file, add an input ref and a focused flag (`onFocus`/`onBlur`). While the field is focused, subscribe to `Keyboard.addListener("keyboardDidHide")` and blur the field, unsubscribing on blur or unmount (design decision 2). Verify: `npx tsc --noEmit` and `npm run lint`.
- [x] 2.3 Update C-S05 in `guidelines/test catalog` and its test:
  - The field has `submitBehavior` `blurAndSubmit` and `returnKeyType` `done`.
  - Submitting ends the edit and calls `onFeedbackCommit` once.
  - A `keyboardDidHide` emitted while the field is focused blurs it and calls `onFeedbackCommit` once.
  - One emitted while it isn't focused calls nothing.
  - The listener is removed on unmount.

  Verify: `npm test` for that component test passes.
- [x] 2.4 Add UI-T14 to `guidelines/test catalog` (or the next free UI-T id, if `remove-finished-set-on-hold` took UI-T14; it plans to use the same id) and its test in the tracking values screen test. The test types feedback and saves it in three ways: Enter, keyboard hide, then blur. After each one, the `SessionExercise.feedback` row holds the latest text. A prefilled value with a line break stays unchanged when it isn't edited. Extend UI-T12 so that the lock still saves text that wasn't submitted. Verify: the tests pass.
- [x] 2.5 Update R-TRK-13 in `guidelines/SPEC-LLM-v2.md` per design decision 4. Verify: the wording matches the delta.

## 3. Verify

- [x] 3.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`, and report any failure. Verify: all of them pass.
- [x] 3.2 On the emulator, check three cases. In each one, read the feedback back from the DB (the device's DB, as in the gymtest-emulator memory):
  - Typing then Enter closes the keyboard, adds no newline, and saves.
  - Typing then the Android back key closes the keyboard and saves.
  - Finishing the last set locks the field.

  Add a device-checklist entry DV-n for the back-key case. Verify: the entry exists with the observed result.
- [x] 3.3 Before archiving, check again whether `remove-finished-set-on-hold` is archived (design decision 5). It may have been archived since task 1.1. If it is, and this delta doesn't already contain its edit, copy "Feedback field behavior" again from `openspec/specs/session-tracking/spec.md` and re-apply only this change's edit (the edit-end sentence and the five scenarios). Leave this unticked until it has been run right before `/opsx:archive`. Verify: `openspec validate commit-feedback-on-edit-end --strict` passes. If the other change is archived, the delta's block also contains its un-record sentence and "Un-recording unlocks the feedback". If it isn't, the block matches the main spec plus this change's edit only.
