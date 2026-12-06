# Design

## Context

- The feedback field is a `FilledInput` (a plain `TextInput`) in `src/components/tracking-exercise.tsx`, with `multiline`, `onChangeText={onFeedbackChange}` and `onEndEditing={onFeedbackCommit}`. `commitFeedback(e)` in `use-tracking-session.ts` writes `setFeedback(sessionId, e + 1, text)` on every call, so it's already idempotent.
- `onEndEditing` fires on blur. On a multiline field, Enter inserts `\n` and doesn't blur. On Android, hiding the keyboard (back or the IME hide key) doesn't blur the `TextInput`, so `onEndEditing` doesn't fire.
- The lock (`feedbackLocked={exerciseDone(row)}`), and the commit when an exercise's last timer is consumed (the `doneRef` effect), already match the requested "read-only after the last set".
- The screen scrolls in `KeyboardScrollView` (react-native-keyboard-controller 1.22.7, R-KBD-1), on React Native 0.88.

## Goals / Non-Goals

**Goals:**
- Enter, a keyboard close and a focus loss each end the edit and save it, once per edit.

**Non-Goals:**
- Saving on every keystroke (debounced autosave).
- Changing the lock rule, Clear, Complete, or the Replay feedback editing.
- Removing newlines from feedback that was saved before.

## Decisions

1. **Enter: `submitBehavior="blurAndSubmit"` on the multiline field.** React Native's `submitBehavior` replaces the deprecated `blurOnSubmit`. On a multiline input, `blurAndSubmit` makes Enter submit and blur instead of inserting a newline, and the blur fires `onEndEditing`, which saves. `returnKeyType="done"` labels the key. `multiline` stays, so long text wraps and old multi-line values still display. Alternative: a single-line field. Rejected, because it would cut long text and old multi-line values off to one line.
2. **Keyboard close: blur the focused field on keyboard hide.** The card keeps a ref to the input and a `focused` flag (`onFocus`/`onBlur`). A `Keyboard.addListener("keyboardDidHide", …)` from react-native, subscribed while the field is focused and removed on blur or unmount, calls `ref.current?.blur()`. The blur goes through the same `onEndEditing` path, so there's one save path and no double write. Alternative: keyboard-controller's `KeyboardEvents`. It would work too, but the react-native `Keyboard` events are enough for a hide notification, and the Jest preset can mock them. The device check (task 3.2) confirms that the event fires with keyboard-controller installed.
3. **A blur caused by locking needs no extra code.** When the last timer is consumed, the `doneRef` effect commits, and the field turns `editable={false}`. A later blur then commits the same text again, which is harmless (idempotent).
4. **Spec text.** In R-TRK-13 of `guidelines/SPEC-LLM-v2.md`, "edits are recorded when editing ends" is extended with "(focus lost, Enter, which ends the edit instead of adding a line break, or the keyboard closed while the field is focused)".
5. **Shared requirement with `remove-finished-set-on-hold`.** Both changes MODIFY "Feedback field behavior" in `session-tracking`, and each delta copies the requirement as it is in the main spec today (`refine-set-tracking`, archived 2026-12-06). Archiving replaces the whole requirement block with the delta's copy, so the change archived second would drop the first one's edit. That change must therefore carry both edits.
   - This change's own edit: the description sentence "An edit SHALL be recorded each time it ends: when the field loses focus, when the user presses Enter (which ends the edit and closes the keyboard instead of inserting a line break), and when the keyboard is closed while the field is focused.", placed after the clear-button sentence. It also adds five scenarios: "Recorded when focus moves away", "Enter ends the edit", "Closing the keyboard ends the edit", "Every edit is recorded" and "Existing line breaks are kept".
   - The other change's edit: the closing sentence "When one of the exercise's sets is un-recorded, the field SHALL become editable again, …", and the scenario "Un-recording unlocks the feedback".
   - The check runs twice. At the start of apply (task 1.1) it merges early, so the tests and the delta agree. Just before archiving (task 3.3) it runs again, because the other change may have been archived in between. If the other change is already archived: copy the requirement again from `openspec/specs/session-tracking/spec.md` and re-apply only this change's edit. `remove-finished-set-on-hold` has the mirror rule (its design decision 8), so the order doesn't matter for the spec.

## Risks / Trade-offs

- [No more line breaks] Users can no longer type a multi-line note. → It's what "Enter saves" implies, and the text still wraps. The proposal states it.
- [Hide listener on Android] If keyboard-controller ever stops RN's `keyboardDidHide` from firing, the close case wouldn't save. The text would still be saved on blur, on Complete and on lock. → The device check covers it.
- [Extra writes] Every edit end writes, even when the text didn't change. → A single-row update, negligible.
