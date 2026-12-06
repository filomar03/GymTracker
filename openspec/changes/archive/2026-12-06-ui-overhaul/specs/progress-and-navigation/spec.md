# Spec Delta

## MODIFIED Requirements

### Requirement: Day screen session list
The day screen SHALL be titled with its date and SHALL list the completed sessions that started on that date, oldest first, as cards showing the workout title, the start time labelled "Started at" (for example "Started at 14:32"), and the duration labelled "Duration" (for example "Duration 45 min"). Sessions of archived plan versions SHALL be listed too. Tapping a card SHALL open that session's detail screen in place of the day screen, so that going back from the detail returns to the Progress calendar. Whenever the day screen loses focus (for example by switching tab or by opening a screen over the tabs) it SHALL be removed from the navigation stack, so returning to the Progress tab shows the calendar. When the day screen is opened for a date with exactly one session, it SHALL show that session's detail screen instead; when the date has no sessions, it SHALL say so.

#### Scenario: Cards for each session
- **WHEN** the day screen shows a date with two completed sessions
- **THEN** two cards are listed, oldest first, each with the workout title, start time, and duration

#### Scenario: Card labels
- **WHEN** a session started at 14:32 and lasted 45 minutes
- **THEN** its card shows "Started at 14:32" and "Duration 45 min"

#### Scenario: In-progress session card
- **WHEN** one of the day's sessions is still in progress
- **THEN** no card is listed for it

#### Scenario: Empty day
- **WHEN** the day screen is opened for a date with no sessions
- **THEN** a message says there are no sessions on that day

#### Scenario: Opening a session replaces the day screen
- **WHEN** the user taps a session card on the day screen and then goes back from the session detail
- **THEN** the Progress calendar is shown, not the day screen

#### Scenario: Switching tab dismisses the day screen
- **WHEN** the day screen is open and the user taps the Workouts tab, then the Progress tab
- **THEN** the Progress calendar is shown, not the day screen

#### Scenario: Opening a screen over the tabs dismisses the day screen
- **WHEN** the day screen is open with a session in progress and the user taps the Resume card, then goes back from the tracking screen
- **THEN** the Progress calendar is shown, not the day screen

#### Scenario: Deleting from the day list keeps the screen
- **WHEN** the user long-presses a card on the day screen and confirms the deletion
- **THEN** the day screen stays open and its list reloads in place

### Requirement: Session detail tabs
The session detail screen SHALL show the session's workout title, its date, the time it started and its duration (end minus start, shown as whole minutes, at least 1, in the same form as on the day screen) next to the date, in the device's local timezone, and a top tab bar with exactly two views, Replay and Graphs. The workout title SHALL be shown in the accent colour, as a tappable title: tapping it SHALL open the view screen of the plan version the session belongs to, whether that version is active or archived. The header SHALL leave clear vertical space between the title and the date, start time and duration. Edit and Delete SHALL be icon actions in the app bar (see the app-theming capability); while a Replay edit is in progress they are replaced by Save and Cancel icon actions. Replay SHALL be selected when the screen opens, and selecting a tab SHALL switch the content below it without leaving the screen. For an unknown session id the screen SHALL say the session was not found.

#### Scenario: Opens on Replay
- **WHEN** the user opens a session from the calendar or the day screen
- **THEN** the screen shows the workout title and date, a tab bar with "Replay" and "Graphs", and the Replay view selected

#### Scenario: Header shows start time and duration
- **WHEN** a session that started on 29 October 2026 at 14:32 local time and ended 45 minutes later is opened
- **THEN** the header shows the date together with the start time "14:32" and a duration of 45 minutes

#### Scenario: Header follows a date edit
- **WHEN** the user edits the session's end in Replay so the session lasts 60 minutes and saves
- **THEN** the header shows a duration of 60 minutes

#### Scenario: Switching tabs
- **WHEN** the user selects the Graphs tab and then Replay again
- **THEN** the corresponding view is shown each time and the session being viewed does not change

#### Scenario: Unknown session
- **WHEN** the screen is opened for a session id that does not exist
- **THEN** a "Session not found" message is shown and no tab bar is needed

#### Scenario: Tappable title is accent-coloured
- **WHEN** a session's detail screen is displayed
- **THEN** the workout title is shown in the accent colour and tapping it opens the plan version's view screen

#### Scenario: Edit and Delete are app-bar icons
- **WHEN** the Replay view is selected and not being edited
- **THEN** the app bar shows an Edit icon action and a Delete icon action, with the accessibility labels "Edit" and "Delete"

#### Scenario: Editing swaps the app-bar actions
- **WHEN** the user taps the Edit icon action
- **THEN** the app bar shows a Save icon action and a Cancel icon action, with the labels "Save" and "Cancel", in place of Edit and Delete

#### Scenario: Title opens the session's plan version
- **WHEN** the user taps the workout title of a session tracked on plan version P
- **THEN** the view screen of P is shown, with the Reactivate control when P is archived and without it when P is active; going back returns to the session

### Requirement: Editing a session in Replay
The Replay view SHALL offer an Edit action that makes each set's reps, each set's weight (labelled in kg), each exercise's feedback, and the session's start and end date and time editable. The start and end SHALL be two fields labelled "Started" and "Ended", prefilled with the session's start and end in the device's local timezone and changed only through a date picker (opened by tapping the date) or a time picker (opened by tapping the time), never by typing. Picking a date SHALL keep the time and picking a time SHALL keep the date; dismissing a picker SHALL change nothing. Saving SHALL write the changed values to the session and return the view to read-only showing them; cancelling SHALL discard all changes. Reps SHALL be whole numbers of at least 0 and weights numbers of at least 0; a blank or invalid entry SHALL block saving with a message. Clearing the feedback SHALL record no feedback. An end before the start, or an end in the future, SHALL block saving: none of the dates and none of the other edits SHALL be written, a toast SHALL state the reason, and the view SHALL stay in edit mode. The session's completion state SHALL NOT change, and an end time the user did not edit SHALL stay exactly as stored.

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
- **WHEN** the user taps the date of the "Started" field, picks a day, then taps its time and picks a time
- **THEN** the field shows the chosen local date and time

#### Scenario: Picking a date
- **WHEN** the user taps the date of the "Started" field and picks 20 October
- **THEN** a date picker opens, and once the choice is confirmed the field shows 20 October with the time it had

#### Scenario: Picking a time
- **WHEN** the user taps the time of the "Started" field and picks 18:05
- **THEN** a time picker opens, and once the choice is confirmed the field shows 18:05 on the date it had

#### Scenario: Dismissing a picker changes nothing
- **WHEN** the user opens the date or the time picker and cancels or taps outside it
- **THEN** the field keeps the value it had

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
