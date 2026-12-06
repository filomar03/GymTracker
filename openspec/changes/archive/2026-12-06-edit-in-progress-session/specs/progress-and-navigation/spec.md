## MODIFIED Requirements

### Requirement: Session detail tabs
The session detail screen SHALL show the session's workout title, its date, the time it started and, for a completed session, its duration (end minus start, shown as whole minutes, at least 1, in the same form as on the day screen) next to the date, in the device's local timezone, and a top tab bar with exactly two views, Replay and Graphs. For the session in progress, "In progress" SHALL take the place of the duration. The workout title SHALL be shown in the accent colour, as a tappable title: tapping it SHALL open the view screen of the plan version the session belongs to, whether that version is active or archived. The header SHALL leave clear vertical space between the title and the date, start time and duration. Edit and Delete SHALL be icon actions in the app bar (see the app-theming capability), the session in progress having no Delete; while a Replay edit is in progress they are replaced by Save and Cancel icon actions. Replay SHALL be selected when the screen opens, and selecting a tab SHALL switch the content below it without leaving the screen. For an unknown session id the screen SHALL say the session was not found.

#### Scenario: Opens on Replay
- **WHEN** the user opens a session from the calendar or the day screen
- **THEN** the screen shows the workout title and date, a tab bar with "Replay" and "Graphs", and the Replay view selected

#### Scenario: Header shows start time and duration
- **WHEN** a session that started on 29 October 2026 at 14:32 local time and ended 45 minutes later is opened
- **THEN** the header shows the date together with the start time "14:32" and a duration of 45 minutes

#### Scenario: Header of the session in progress
- **WHEN** the session in progress, started on 12 November 2026 at 18:05 local time, is opened from the Resume card
- **THEN** the header reads "Thu 12 Nov 2026 · 18:05 · In progress" and shows no duration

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
- **WHEN** the Replay view of a completed session is selected and not being edited
- **THEN** the app bar shows an Edit icon action and a Delete icon action, with the accessibility labels "Edit" and "Delete"

#### Scenario: Editing swaps the app-bar actions
- **WHEN** the user taps the Edit icon action
- **THEN** the app bar shows a Save icon action and a Cancel icon action, with the labels "Save" and "Cancel", in place of Edit and Delete

#### Scenario: Title opens the session's plan version
- **WHEN** the user taps the workout title of a session tracked on plan version P
- **THEN** the view screen of P is shown, with the Reactivate control when P is archived and without it when P is active; going back returns to the session

### Requirement: Editing a session in Replay
The Replay view SHALL offer an Edit action that makes each set's reps, each set's weight (labelled in kg), each exercise's feedback, and the session's start and end date and time editable. The start and end SHALL be two fields labelled "Started" and "Ended", prefilled with the session's start and end in the device's local timezone and changed only through a date picker (opened by tapping the date) or a time picker (opened by tapping the time), never by typing. Picking a date SHALL keep the time and picking a time SHALL keep the date; dismissing a picker SHALL change nothing. For the session in progress only the "Started" field SHALL be shown: its end SHALL NOT be editable and SHALL stay empty. Saving SHALL write the changed values to the session and return the view to read-only showing them; cancelling SHALL discard all changes. Reps SHALL be whole numbers of at least 0 and weights numbers of at least 0; a blank or invalid entry SHALL block saving with a message. Clearing the feedback SHALL record no feedback. An end before the start, an end in the future, or, for the session in progress, a start in the future, SHALL block saving: none of the dates and none of the other edits SHALL be written, a toast SHALL state the reason, and the view SHALL stay in edit mode. The session's completion state SHALL NOT change, and a date the user did not edit SHALL stay exactly as stored.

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

#### Scenario: Session in progress shows only the start
- **WHEN** the user taps Edit on the session in progress
- **THEN** a "Started" field prefilled with its start is shown, and no "Ended" field

#### Scenario: Start of the session in progress saved
- **WHEN** the user sets "Started" of the session in progress 15 minutes earlier and saves
- **THEN** the header shows the new start time with "In progress", the session is still in progress with no end, and the Resume card shows the new start time once the tabs are shown again

#### Scenario: Future start of the session in progress
- **WHEN** the user sets "Started" of the session in progress to a moment in the future and taps Save
- **THEN** nothing is written, a toast says the start cannot be in the future, and the view stays in edit mode

### Requirement: Resume card is shared across all tab screens
While a session is in progress, a single Resume card SHALL be pinned directly above the tab bar on every screen inside the tabs: Workouts home, the Progress calendar and nested tab screens such as the Progress day screen. Like the tab bar, it SHALL stay in place when switching tabs. It SHALL NOT be shown on screens pushed over the tabs. Its appearance and tap (resume) SHALL be unchanged; its hold SHALL present the in-progress choice with an added Edit option that opens the session detail screen of the session in progress.

#### Scenario: Card stays still while switching tabs
- **WHEN** a session is in progress and the user switches from Workouts to Progress
- **THEN** the Resume card remains visible and stationary above the tab bar while the screen content transitions

#### Scenario: Card absent when no session is in progress
- **WHEN** no session is in progress
- **THEN** no Resume card or divider is shown on any tab screen

#### Scenario: Card shown on a nested tab screen
- **WHEN** a session is in progress and the user opens the Progress day screen from the calendar
- **THEN** the Resume card is shown above the tab bar, with the same tap and hold behaviour

#### Scenario: Card shown throughout a tab round trip from the day screen
- **WHEN** a session is in progress, the Progress day screen is open, and the user taps the Workouts tab, then the Progress tab
- **THEN** the Resume card is shown at every step: on the day screen, on Workouts home, and on the Progress calendar (the day screen was dismissed when it lost focus)

#### Scenario: Card hidden over pushed screens
- **WHEN** a session is in progress and the user opens a screen pushed over the tabs (tracking, create, edit, plan view, session detail)
- **THEN** the Resume card is not shown on that screen

#### Scenario: Card updates after Complete or Discard
- **WHEN** the user completes or discards the in-progress session from the card's hold dialog
- **THEN** the card disappears from every tab screen without switching tabs

#### Scenario: Day screen updates after Complete or Discard from the card
- **WHEN** the day screen for today is open while a session started today is in progress, and the user completes or discards that session from the card's hold dialog
- **THEN** the day screen's list reloads in place: a completed session is now listed with its duration, and a discarded one leaves the list unchanged

#### Scenario: Edit from the card
- **WHEN** a session is in progress and the user holds the Resume card on any tab screen and chooses Edit
- **THEN** the session detail screen of the session in progress is shown over the tabs; going back shows the tabs with the Resume card

### Requirement: Session in progress is hidden from Progress
A session that is not yet completed SHALL NOT be shown anywhere under Progress: the calendar SHALL NOT highlight a day because of it, tapping a day SHALL count only completed sessions (a day with only the session in progress is inert), the day screen SHALL NOT list it, and the Graphs view SHALL NOT plot its values. Its session detail SHALL be reachable only through Edit in the Resume card's hold dialog; opening the session detail route for it any other way, a deep link included, SHALL show "Session not found". Once it is completed it SHALL appear in all of these; once discarded it SHALL leave no trace.

#### Scenario: Calendar ignores the session in progress
- **WHEN** a session started today is in progress and no completed session started today
- **THEN** today is not highlighted and tapping it does nothing

#### Scenario: Completing highlights the day
- **WHEN** the user completes that session from the tracking screen or from the Resume card's hold dialog
- **THEN** today is highlighted on the calendar, without switching tabs when completed from the card

#### Scenario: Graphs ignore the session in progress
- **WHEN** a session of the same plan chain is in progress and the user opens the Graphs tab of an older session
- **THEN** no point is drawn for the session in progress

#### Scenario: Deep link to the session in progress
- **WHEN** the session detail route of the session in progress is opened by a deep link
- **THEN** "Session not found" is shown, with no tabs and no actions

### Requirement: Deleting a session from its detail screen
The Replay view SHALL offer a Delete action next to Edit while it is read-only, and SHALL NOT show it while editing or for the session in progress. Delete SHALL ask the user to confirm. On confirmation the session and all of its recorded data SHALL be deleted and the user SHALL be returned to the Progress calendar, whichever screen the session was opened from. Cancelling SHALL change nothing.

#### Scenario: Delete the only session of a day
- **WHEN** the user opens a day's only session from the calendar, taps Delete and confirms
- **THEN** the session is deleted, the Progress calendar is shown, and that day is no longer highlighted

#### Scenario: Delete from a day with two sessions
- **WHEN** the user opens one of a day's two sessions from the day screen, taps Delete and confirms
- **THEN** the session is deleted and the Progress calendar is shown, not the day screen; the day stays highlighted, and tapping it opens the remaining session

#### Scenario: Cancel keeps the session
- **WHEN** the user taps Delete and cancels the confirmation
- **THEN** the session detail screen stays open and the session is unchanged

#### Scenario: Not available while editing
- **WHEN** the Replay view is in edit mode
- **THEN** no Delete action is shown; Cancel and Save are

#### Scenario: Not available for the session in progress
- **WHEN** the session in progress is opened from the Resume card
- **THEN** the Replay view offers Edit and no Delete; discarding stays in the Resume card's hold dialog

## ADDED Requirements

### Requirement: Graphs wait for the session in progress
For the session in progress, the Graphs tab SHALL stay in the tab bar and remain reachable by tap and swipe. Instead of the switch, period controls and graphs, it SHALL show only the message "Graphs are available once the session is complete". Once the session is completed and opened from Progress, its Graphs tab SHALL behave as for any completed session.

#### Scenario: Graphs placeholder
- **WHEN** the user opens the session in progress from the Resume card and selects the Graphs tab
- **THEN** only "Graphs are available once the session is complete" is shown, with no graph, switch or period control

#### Scenario: Replay draft survives the Graphs tab
- **WHEN** the user edits a set of the session in progress in Replay, switches to Graphs and back without saving
- **THEN** the unsaved edit is still in the Replay draft
