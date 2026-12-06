# Proposal

## Why

R-TRK-13 says feedback edits are recorded "when editing ends". The tracking screen's feedback field only hears `onEndEditing`, though. Today, closing the Android keyboard with back or the hide-keyboard key usually leaves the field focused, so nothing is saved. Enter inserts a newline (the field is multiline) and saves nothing. Typed feedback can then sit unsaved until another field takes focus or Complete is tapped, and it's lost if the app is killed in between. Every way of finishing an edit should save it.

## What Changes

- The feedback field saves its text to the database each time an edit ends, in any of these ways:
  - The field loses focus (unchanged).
  - **Enter is pressed:** it now ends the edit and closes the keyboard, instead of inserting a newline.
  - **The keyboard is closed while the field is focused** (Android back or the hide-keyboard key, iOS interactive dismiss): the field loses focus and the text is saved.
- Feedback typed from now on is one paragraph: Enter no longer inserts a newline. Long text still wraps over several lines in the field. Existing feedback that already contains newlines is shown and kept as it is.
- What stays as it is:
  - The text is still saved on Complete.
  - Clear still saves an empty feedback.
  - The field still becomes view-only once every timer of the exercise is consumed (done, ringing or skipped), and the text it holds at that moment is saved.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `session-tracking`: "Feedback field behavior" now lists the moments an edit is saved (focus lost, Enter, keyboard closed) and says Enter ends the edit.

## Impact

- Code:
  - `src/components/tracking-exercise.tsx`: the feedback `FilledInput` gets `submitBehavior="blurAndSubmit"`, plus a ref and a keyboard-hide listener that blurs it while it's focused.
  - `src/hooks/use-tracking-session.ts`: no change. `commitFeedback` already writes on each call.
- Tests: C-S05 and UI-T12, plus a new UI entry, in `guidelines/test catalog` and their tests.
- Docs: R-TRK-13 in `guidelines/SPEC-LLM-v2.md`. No database change.
- Overlap with the pending change `remove-finished-set-on-hold`, which also modifies "Feedback field behavior" (the requirement text comes from `refine-set-tracking`, archived 2026-12-06). Whichever is archived second carries both edits; see design.md decision 5.
