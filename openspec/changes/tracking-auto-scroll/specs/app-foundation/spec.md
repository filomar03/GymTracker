## ADDED Requirements

### Requirement: Focused text fields stay above the keyboard
On every screen that has text fields (tracking, Create plan, Edit plan, and the session Replay in Edit mode), a field gaining focus SHALL be scrolled so that it sits a little above the keyboard. For a multiline field the caret SHALL sit there, following it as the field grows. This SHALL also hold for fields at the end of the content: while the keyboard is open the scrollable area SHALL extend by the keyboard's height, and the extra space SHALL go when it closes. Sticky footers (Complete workout, Save) SHALL keep their place and MAY be covered by the keyboard.

#### Scenario: Typed weight on the last tracking card
- **WHEN** the user taps the weight label of the last exercise's set on the tracking screen and the numeric keyboard opens
- **THEN** the weight field is visible a little above the keyboard

#### Scenario: Feedback field of the last tracking card
- **WHEN** the user taps the feedback field of the last exercise, which sits at the end of the content
- **THEN** the field is visible a little above the keyboard, though the content was too short to scroll that far without the keyboard

#### Scenario: Last exercise row on Create plan
- **WHEN** on Create plan the user taps the rest field of the last exercise row
- **THEN** the rest field is visible a little above the keyboard

#### Scenario: Growing tips field
- **WHEN** on Create or Edit plan the user types several lines into an exercise's tips field
- **THEN** the caret stays visible above the keyboard as the field grows

#### Scenario: Edit plan
- **WHEN** on Edit plan the user taps a field of the last exercise row
- **THEN** that field is visible a little above the keyboard

#### Scenario: Replay edit
- **WHEN** in a session's Replay Edit mode the user taps the feedback field of the last exercise
- **THEN** the field is visible a little above the keyboard

#### Scenario: Keyboard closes
- **WHEN** the keyboard closes
- **THEN** the extra scrollable space is removed and the content stays usable

#### Scenario: Reordering still works
- **WHEN** on Create plan the user drags an exercise row by its handle to a new position
- **THEN** the rows reorder as before, without the scroll view taking over the drag
