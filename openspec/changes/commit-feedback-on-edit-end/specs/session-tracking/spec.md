## MODIFIED Requirements

### Requirement: Feedback field behavior
Each exercise's feedback field SHALL show the session's feedback (prefilled from the chain's last session), SHALL record the user's edits, and SHALL offer a clear button that empties and records the field as empty. An edit SHALL be recorded each time it ends: when the field loses focus, when the user presses Enter (which ends the edit and closes the keyboard instead of inserting a line break), and when the keyboard is closed while the field is focused. An untouched prefilled value SHALL remain recorded as-is. Once every timer of the exercise is consumed (finished, ringing or skipped, so every set is recorded), the field SHALL be view-only: it SHALL show the feedback without accepting input, and the clear button SHALL NOT be offered. Text typed until that moment SHALL be recorded. This includes resuming a session whose exercise is already fully recorded.

#### Scenario: Clearing feedback
- **WHEN** the user taps the clear button of a prefilled feedback field
- **THEN** the field is empty and the exercise's feedback is recorded as empty

#### Scenario: Recorded when focus moves away
- **WHEN** the user types "Felt heavy" in an exercise's feedback field and then taps another field or control
- **THEN** "Felt heavy" is recorded as the exercise's feedback

#### Scenario: Enter ends the edit
- **WHEN** the user types "Felt heavy" in a feedback field and presses Enter
- **THEN** no line break is added, the keyboard closes, the field is no longer focused, and "Felt heavy" is recorded as the exercise's feedback

#### Scenario: Closing the keyboard ends the edit
- **WHEN** the user types "Felt heavy" in a feedback field and closes the keyboard (Android back or the keyboard's hide key) without leaving the field
- **THEN** the field is no longer focused and "Felt heavy" is recorded as the exercise's feedback

#### Scenario: Every edit is recorded
- **WHEN** the user records "Felt heavy" by pressing Enter, then focuses the field again, changes the text to "Felt light" and closes the keyboard
- **THEN** the exercise's feedback is recorded as "Felt light"

#### Scenario: Existing line breaks are kept
- **WHEN** the session's prefilled feedback contains a line break and the user does not edit it
- **THEN** the field shows it over two lines and it stays recorded unchanged

#### Scenario: Feedback locks with the exercise's last timer
- **WHEN** the timer of an exercise's last set is skipped, or reaches zero, while its other sets are recorded
- **THEN** that exercise's feedback field no longer accepts input and has no clear button, while other exercises' fields stay editable

#### Scenario: Text being typed is kept
- **WHEN** the user is typing feedback for an exercise and its last timer reaches zero
- **THEN** the typed text is recorded as the exercise's feedback and shown read-only

#### Scenario: Locked after resuming
- **WHEN** the user resumes a session in which every set of an exercise is recorded
- **THEN** that exercise's feedback field is view-only
