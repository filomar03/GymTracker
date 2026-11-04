## MODIFIED Requirements

### Requirement: Editing a session in Replay
The Replay view SHALL offer an Edit action that makes each set's reps, each set's weight (labelled in kg), each exercise's feedback, and the session's start and end date and time editable. The start and end SHALL be two fields labelled "Started" and "Ended", prefilled with the session's start and end in the device's local timezone and changed only through a date picker followed by a time picker. Saving SHALL write the changed values to the session and return the view to read-only showing them; cancelling SHALL discard all changes. Reps SHALL be whole numbers of at least 0 and weights numbers of at least 0; a blank or invalid entry SHALL block saving with a message. Clearing the feedback SHALL record no feedback. An end before the start, or an end in the future, SHALL block saving: none of the dates and none of the other edits SHALL be written, a toast SHALL state the reason, and the view SHALL stay in edit mode. The session's completion state SHALL NOT change, and an end time the user did not edit SHALL stay exactly as stored.

#### Scenario: Edit and save
- **WHEN** the user taps Edit, changes the reps of one set and the feedback of one exercise, and taps Save
- **THEN** the view is read-only again showing the new values, and reopening the session shows them too

#### Scenario: Cancel discards
- **WHEN** the user taps Edit, changes a weight or the start date, and taps Cancel
- **THEN** the view is read-only again showing the original values and dates

#### Scenario: Invalid weight blocks saving
- **WHEN** the user enters a weight that is not a number of at least 0 and taps Save
- **THEN** nothing is written, a message explains the problem, and the view stays in edit mode

#### Scenario: Blank weight blocks saving
- **WHEN** the user empties a set's weight field and taps Save
- **THEN** nothing is written, a message explains the problem, and the view stays in edit mode

#### Scenario: Zero weight is saved
- **WHEN** the user changes a set's weight to 0 and taps Save
- **THEN** the set shows "0 kg" afterwards

#### Scenario: Clearing feedback
- **WHEN** the user empties an exercise's feedback and saves
- **THEN** that exercise shows no feedback afterwards

#### Scenario: Dates prefilled in local time
- **WHEN** on a device in UTC+1 the user edits a session stored as started 2026-10-28T23:30:00Z
- **THEN** the "Started" field shows 29 October 2026 at 00:30

#### Scenario: Picking a date and time
- **WHEN** the user taps the "Started" field
- **THEN** a date picker opens and, once a date is chosen, a time picker opens; the field then shows the chosen local date and time

#### Scenario: Dates edited and saved
- **WHEN** the user sets "Started" to 20 October 18:00 and "Ended" to 20 October 19:15 and saves
- **THEN** the screen header shows 20 October, the session appears on 20 October on the Progress calendar and no longer on its old day, and reopening it shows the same start and end

#### Scenario: End before start
- **WHEN** the user sets "Ended" earlier than "Started" and taps Save
- **THEN** no date and no other edit is written, a toast says the session cannot end before it started, and the view stays in edit mode

#### Scenario: Future end
- **WHEN** the user sets "Ended" to a moment in the future and taps Save
- **THEN** no date and no other edit is written, a toast says the end cannot be in the future, and the view stays in edit mode

#### Scenario: Untouched dates are not rewritten
- **WHEN** the user edits only a set's reps and saves
- **THEN** the session's stored start and end are exactly as before
