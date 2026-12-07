# progress-and-navigation Specification

## Purpose

Defines the app's screens and navigation as implemented: plan creation, edit and view (including reactivation of archived plans), and, as they are built, the progress calendar, day and session detail screens. The normative product spec is `guidelines/SPEC-LLM.md`.

## Requirements

### Requirement: Create screen form
The plan creation screen SHALL present a title field and an editable exercise list in which each exercise has fields for name, tips, slider step, sets, reps, RIR, and rest. The screen SHALL provide a control to add an exercise and a control to remove an individual exercise, and SHALL start with one empty exercise row. An exercise row's slider step SHALL start at 0.5 and its RIR field SHALL start empty. When the exercise name, once committed, matches (by trimmed name) an exercise that already exists, the slider step field SHALL be filled with that exercise's stored slider step, unless the user has typed a value in that field; a name that matches no existing exercise SHALL leave the field unchanged.

#### Scenario: Screen starts with one empty exercise
- **WHEN** the create screen is opened
- **THEN** it shows a blank title field and exactly one empty exercise row whose slider step shows 0.5 and whose RIR field is empty

#### Scenario: Exercises can be added and removed
- **WHEN** the user taps the add-exercise control and then removes one row
- **THEN** the list reflects both changes, with the remaining rows keeping their fields and their relative order

#### Scenario: New exercise keeps the default step
- **WHEN** the user enters a name no exercise has and leaves the name field
- **THEN** the slider step field still shows 0.5 and can be edited

#### Scenario: Existing exercise prefills its step
- **WHEN** an exercise "Squat" is stored with slider step 2.5 and the user enters "Squat" in a row and leaves the name field
- **THEN** that row's slider step field shows 2.5

#### Scenario: A typed step is not overwritten
- **WHEN** the user has typed 1 in a row's slider step field and then commits a name matching an exercise stored with step 2.5
- **THEN** the field still shows 1

#### Scenario: RIR is saved with the exercise
- **WHEN** the user enters 1 in a row's RIR field and saves a valid plan
- **THEN** the saved plan's exercise has RIR target 1

#### Scenario: RIR is not prefilled from another plan
- **WHEN** an exercise "Squat" exists in another plan with RIR 3 and the user commits "Squat" in a new row
- **THEN** the row's RIR field stays as it was

### Requirement: Create screen drag reordering
An exercise row in the create screen SHALL be movable by dragging to any other position in the list, and the order of the list at save time SHALL be the exercise order of the saved plan.

#### Scenario: Dragging moves an exercise
- **WHEN** the user drags an exercise to another position in the list
- **THEN** the exercise appears at the dropped position and the other exercises shift accordingly

#### Scenario: Saved plan keeps the dragged order
- **WHEN** the user reorders the exercises by dragging and saves the plan
- **THEN** the saved plan's exercises are in the order displayed at save time

### Requirement: Create screen save
Saving from the create screen SHALL persist a new plan as an active chain root with the entered title and the exercise list in the displayed order, SHALL return the user to the home screen, and the new plan's card SHALL appear on it.

#### Scenario: Saving creates the plan on home
- **WHEN** the user enters a title and at least one exercise and saves
- **THEN** the plan is persisted as an active chain root, the home screen is shown, and the new plan's card appears in the list

### Requirement: Create screen input validation
Saving SHALL be rejected with a visible message and no plan persisted when the title is blank, an exercise has a blank name, sets or reps are not a positive integer, RIR is blank or not an integer from 0 to 5, rest is negative, or the slider step is not a number greater than 0. The create screen SHALL require at least one exercise before saving.

#### Scenario: Blank title is rejected
- **WHEN** the user saves with a blank title
- **THEN** no plan is created and the user sees a message that the plan needs a title

#### Scenario: Invalid exercise values are rejected
- **WHEN** the user saves with an exercise whose sets are not a positive integer
- **THEN** no plan is created and the user sees a message naming that exercise's problem

#### Scenario: Invalid RIR is rejected
- **WHEN** the user saves with an exercise whose RIR field is blank, not a number, 1.5, -1 or 6
- **THEN** no plan is created and the user sees a message naming that exercise's problem

#### Scenario: Invalid slider step is rejected
- **WHEN** the user saves with an exercise whose slider step is blank, not a number, or 0 or less
- **THEN** no plan is created and the user sees a message naming that exercise's problem

#### Scenario: Empty exercise list is rejected
- **WHEN** the user saves with no exercises in the list
- **THEN** no plan is created and the user is told that at least one exercise is required

### Requirement: Edit screen form
The plan edit screen SHALL load the plan identified by the route and present the same form as the create screen — a title field and an editable exercise list with name, tips, slider step, sets, reps, RIR, and rest per exercise, add and remove controls, and drag reordering — prefilled with the plan's current title and exercises in their stored order, each exercise's slider step prefilled from its stored value and its RIR from the plan's RIR target.

#### Scenario: Form is prefilled
- **WHEN** the user opens the edit screen for an active plan
- **THEN** the title field shows the plan's title and the list shows its exercises in order with their name, tips, slider step, sets, reps, RIR, and rest

#### Scenario: Exercises can be reordered by dragging
- **WHEN** the user drags an exercise to another position in the edit screen's list
- **THEN** the exercise appears at the dropped position and the other exercises shift accordingly

#### Scenario: RIR change saves a new version
- **WHEN** the user changes only one exercise's RIR from 2 to 1 and saves
- **THEN** a clone with RIR 1 is the active plan, the original is hidden, and the home screen shows the clone

### Requirement: Edit screen save
Saving from the edit screen SHALL apply the edited title and exercise list (in displayed order) to the plan per the modify-as-clone rule and SHALL then return the user to the previous screen. When the exercise list changed, the saved plan is a clone that becomes the active tail and the original is hidden; when only the title changed, the plan is updated in place with no clone.

#### Scenario: Exercise change saves as a clone
- **WHEN** the user changes the exercises or their order and saves
- **THEN** a clone with the edited list is the active plan, the original is hidden, and the home screen shows the clone

#### Scenario: Title-only change saves in place
- **WHEN** the user changes only the title and saves
- **THEN** the same plan keeps its identity with the new title and no clone is created

### Requirement: Edit screen validation and availability
Saving from the edit screen SHALL be rejected with a visible message and no change persisted under the same rules as the create screen (blank title, blank exercise name, non-positive-integer sets or reps, RIR blank or not an integer from 0 to 5, negative rest, empty exercise list). A plan that does not exist or is not the active tail SHALL NOT be editable: the screen SHALL show a message instead of the form.

#### Scenario: Invalid values are rejected
- **WHEN** the user clears the title and saves
- **THEN** the plan is unchanged and the user sees a message that the plan needs a title

#### Scenario: Cleared RIR is rejected
- **WHEN** the user clears an exercise's RIR field and saves
- **THEN** the plan is unchanged, no clone is created, and the user sees a message naming that exercise's problem

#### Scenario: Archived plan is not editable
- **WHEN** the edit route is opened for a plan that is archived or missing
- **THEN** a message says the plan cannot be edited and no form is shown

### Requirement: View screen content
The plan view screen SHALL load the plan identified by the route and show, read-only, the plan title, a link under the title to the plan's parent when the plan has one (whether the parent is active or archived), and one exercise block per exercise in the plan's order. Each block SHALL show the exercise name, tips (when present), and the line "<n> sets · <n> reps · RIR <n> · rest <n> s" ("1 set" and "1 rep" in the singular). Any plan version, active or archived, SHALL be viewable. When no plan exists for the route, the screen SHALL show a not-found message.

#### Scenario: Plan content is shown in order
- **WHEN** the user opens the view screen for a plan with three exercises
- **THEN** the title and three exercise blocks are shown in the plan's order, each with name, tips, sets, reps, RIR, and rest, and no field is editable

#### Scenario: Prescription line includes the RIR target
- **WHEN** an exercise has 3 sets of 8 reps, RIR 2 and 90 s rest
- **THEN** its block reads "3 sets · 8 reps · RIR 2 · rest 90 s"

#### Scenario: Archived version shows its own target
- **WHEN** the user views an archived version whose exercise had RIR 2 before a later version changed it to 1
- **THEN** the archived version's block shows "RIR 2"

#### Scenario: Parent link navigates to the parent
- **WHEN** the viewed plan has a parent and the user taps the link under the title
- **THEN** the parent plan's view screen is shown, even if the parent is archived

#### Scenario: Root plan has no parent link
- **WHEN** the viewed plan has no parent
- **THEN** no parent link is shown

#### Scenario: Missing plan
- **WHEN** the view route is opened for a plan that does not exist
- **THEN** a message says the plan was not found

### Requirement: View screen reactivation
When the viewed plan is archived, the view screen SHALL offer a reactivate control for that plan. Using it SHALL ask the user to confirm, with a message that states the outcome: when the viewed plan has no child it is made active again, otherwise a copy of it becomes the active version. On confirmation the viewed plan SHALL be reactivated and the user SHALL be returned to the previous screen. Cancelling SHALL change nothing. When the viewed plan is active, no reactivate control SHALL be shown, regardless of its parent.

#### Scenario: Reactivating the viewed archived plan
- **WHEN** the viewed plan is archived, has a child, and the user uses the reactivate control and confirms
- **THEN** a clone of the viewed plan becomes the active plan of the chain, the previous screen is shown, and the home screen lists the clone instead of the former active plan

#### Scenario: Reactivating the viewed archived tail
- **WHEN** the viewed plan is archived, has no child, and the user uses the reactivate control and confirms
- **THEN** the viewed plan itself becomes active again, the previous screen is shown, and the home screen lists it with its existing history ("Last tracked" date and duration estimate)

#### Scenario: Confirmation states the outcome
- **WHEN** the user uses the reactivate control
- **THEN** the confirmation says the plan will be made active again when it has no child, and that a copy will become the active version otherwise

#### Scenario: Cancelling reactivation
- **WHEN** the user uses the reactivate control and cancels the confirmation
- **THEN** no plan is created, hidden, or made active

#### Scenario: No control on an active plan
- **WHEN** the viewed plan is active, whether or not its parent is archived
- **THEN** no reactivate control is shown

### Requirement: Progress calendar navigation
The Progress tab SHALL show a month/year picker above the month calendar, starting at the current month. The picker SHALL let the user step to the previous or next month, step to the previous or next year independently of the month, and return to the current month with one control. The calendar SHALL show every day of the selected month as a circle in a week grid (weeks starting on Monday), mark today's date, and highlight the days on which at least one completed session started. The calendar SHALL reflect sessions recorded or deleted elsewhere whenever the tab is shown again.

#### Scenario: Opens on the current month
- **WHEN** the user opens the Progress tab
- **THEN** the calendar shows the current month and year, with today marked

#### Scenario: Stepping month and year
- **WHEN** the user steps forward one month from December 2026
- **THEN** the calendar shows January 2027; and stepping back one year from there shows January 2026

#### Scenario: Back to today
- **WHEN** the user has moved to another month or year and uses the today control
- **THEN** the calendar shows the current month again

#### Scenario: Only session days are interactive
- **WHEN** a day of the shown month has no session
- **THEN** its circle is not highlighted and tapping it does nothing

### Requirement: Opening a day
Tapping a highlighted day SHALL open the session detail screen directly when exactly one session started that day, and SHALL open the day screen for that date when two or more did.

#### Scenario: Single session opens directly
- **WHEN** the user taps a highlighted day with exactly one session
- **THEN** that session's detail screen is shown, and going back returns to the calendar

#### Scenario: Several sessions open the day screen
- **WHEN** the user taps a highlighted day with two or more sessions
- **THEN** the day screen for that date is shown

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

### Requirement: Replay view
The Replay view SHALL list the session's exercises in plan order as read-only cards. Each card SHALL show the exercise name, one line per set with the recorded reps and the weight in kg (up to 3 decimals, 0 shown as "0 kg"), and, at the bottom of the card, the recorded feedback when there is any. A set recorded with 0 reps is a skipped set: its line SHALL read "Skipped" after the set number, with no reps and no weight. Edit mode SHALL still show its reps and weight fields, so it can be corrected. The view SHALL work for sessions of archived plan versions.

#### Scenario: Recorded values shown
- **WHEN** a session whose exercise has two sets recorded as 8 reps at 60 and 6 reps at 62.5 is opened
- **THEN** the exercise card lists "Set 1" with 8 reps and "60 kg", and "Set 2" with 6 reps and "62.5 kg"

#### Scenario: Zero weight
- **WHEN** a set of the session has a weight of 0 and at least 1 rep
- **THEN** its weight is shown as "0 kg"

#### Scenario: Feedback shown
- **WHEN** an exercise of the session has feedback
- **THEN** the feedback text is shown at the bottom of its card, below the sets, and nothing is shown there when it has none

#### Scenario: Skipped set
- **WHEN** a set of the session was recorded with 0 reps at 60, for example because the session was completed before its timer was consumed
- **THEN** its line reads "Set 2 · Skipped", and neither "0 reps" nor "60 kg" is shown for it

#### Scenario: Skipped set can be corrected
- **WHEN** the user taps Edit on a session with a skipped set, sets its reps to 6 and saves
- **THEN** the set's line shows 6 reps and its weight, no longer "Skipped"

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

### Requirement: Graphs view
The Graphs view SHALL show, in plan order inside a vertically scrollable list, one graph per exercise of the session, each in its own card. Each graph SHALL plot, per session of the exercise across every version of the plan chain (including sessions newer than the opened one) that started inside the graph's own window (see "Graph sliding window"), each at its chronological position on the x axis, two lines: a blue line for the average weight of the session's sets, weighted by their reps (the sum of weight × reps over the sum of reps) and a red line for the heaviest, with a legend and a weight axis labelled in kg. The weight axis SHALL start at the largest multiple of 5 kg strictly smaller than the lowest average weight plotted, or at 0 kg when that is less than 5 kg, which is the graph's baseline, and nothing SHALL be drawn below it; it SHALL top out at the smallest multiple of 5 kg strictly greater than the heaviest weight plotted, and SHALL be labelled only at its start, at that top value and halfway between them. No horizontal guide line SHALL be drawn besides the baseline. A graph's plot area is the rectangle in which points can be plotted: from the weight labels to the right end of the baseline, and from the top of the weight axis down to the baseline. Sessions SHALL NOT be drawn as dots, except: the opened session's points SHALL always be drawn as dots, bigger than other dots, in the same colour as their line, and are its only marking (no vertical line SHALL be drawn for it); and the selected session's points SHALL be drawn as dots while its tooltips are open. A session's red point SHALL be drawn 3 px above its true position only when the session's red and blue points are less than 3 px apart, so both stay visible where they coincide; when they are 3 px or more apart, the red point SHALL be drawn at its true position. The legend SHALL name only the two lines and SHALL NOT have a current-session entry. Parts of either line between two sessions that match the opened session's exercise settings (see "Exercise match modes") SHALL be solid and all other parts dotted, whichever plan version the sessions belong to. An exercise with no recorded sets in the chain SHALL show "No recorded weights yet" instead of a graph, and an exercise with a single plotted session SHALL show "Not enough data" instead (see "Graphs need two sessions"). In a graph that is not dense, tapping anywhere in its plot area SHALL select the session whose point is horizontally nearest to the tap, whatever its height and whatever line, if any, was tapped, and SHALL open both of its tooltips, each with its series and exact weight: the heaviest one right above the session's red point and the average one right below its blue point, placed as if that point itself had been tapped. When the session's two points are less than 24 px apart, or when the two tooltips placed that way would overlap each other or one of them would cover the session's other dot, they SHALL instead be stacked together, the heaviest one above the average one, right above the red point or right below the blue one. Tooltips SHALL be drawn entirely inside the plot area. Each graph SHALL have at most one session's tooltips open, and several graphs MAY have theirs open at the same time. A graph's tooltips SHALL close when its plot area is tapped again nearest to the selected session, or when its card is tapped outside the plot area (its title, legend or axis labels); tapping its plot area nearest to another session SHALL move them to that session. Tapping the list outside every card SHALL close the tooltips of every graph. A horizontal drag that starts anywhere in the plot area of a graph that is not dense SHALL select the session horizontally nearest to the finger and open its tooltips, whether or not the graph had tooltips open and wherever the drag started, then move the selection, with its dots and tooltips, to the session nearest to the finger as it moves; the selection SHALL stay where the drag ends. Vertical drags over a graph SHALL scroll the list. A horizontal swipe that starts in the plot area of a graph that is not dense SHALL NOT switch the session's tabs; one that starts anywhere else on the Graphs tab, including a graph's axis labels or the plot area of a dense graph, SHALL. Above the list, one "Exercise match" control SHALL apply to every graph, as "Exercise match modes" describes.

#### Scenario: One graph per exercise
- **WHEN** the Graphs tab of a session with three exercises is shown
- **THEN** three graphs are listed in plan order, each titled with its exercise name

#### Scenario: Average and heaviest lines
- **WHEN** a session of the exercise recorded sets at 60, 62.5 and 65, each of 8 reps
- **THEN** that session's point is at 62.5 on the blue line and at 65 on the red line, and the legend names blue as the average and red as the heaviest

#### Scenario: Average is weighted by reps
- **WHEN** a session of the exercise recorded 10 reps at 100, 10 reps at 100 and 2 reps at 120
- **THEN** that session's point is at 101.818… (2240 / 22) on the blue line, not at the plain mean of 106.67, and at 120 on the red line

#### Scenario: Zero weights count
- **WHEN** a session of the exercise recorded 8 reps at 0 and 8 reps at 20, and another recorded 12 reps at 0 and 4 reps at 20
- **THEN** the first session's point is at 10 and the second's at 5 on the blue line, and both are at 20 on the red line

#### Scenario: Equal average and heaviest
- **WHEN** every set of a session of the exercise recorded the same weight
- **THEN** both lines are visible at that session, the red one 3 px above the blue one

#### Scenario: Red offset only when close
- **WHEN** a session's red and blue points are less than 3 px apart
- **THEN** the red point is drawn 3 px above its true position
- **WHEN** a session's red and blue points are 3 px or more apart
- **THEN** the red point is drawn at its true position, with no offset

#### Scenario: Only the opened session has dots
- **WHEN** a graph with several sessions, including the opened one, is shown and no tooltip is open
- **THEN** only the opened session's two points are drawn as dots; the other sessions appear only as points of the two lines

#### Scenario: Current session in the legend
- **WHEN** a graph has a point for the opened session
- **THEN** that session's points are drawn as dots, bigger than any other dot, in their line's colour (not yellow), no vertical line is drawn, and the legend shows only "Average" and "Heaviest"
- **WHEN** a graph with several sessions has no point for the opened session
- **THEN** it shows no dots until a session is tapped

#### Scenario: Single session
- **WHEN** an exercise has a single session plotted
- **THEN** no graph is drawn, so no dots either; its entry shows "Not enough data"

#### Scenario: Axis starts below the lowest weight
- **WHEN** the average weights of an exercise are between 62 and 78 kg and its heaviest weight is 80 kg
- **THEN** the weight axis runs from 60 kg at the baseline to 85 kg at the top, it is labelled only "60 kg", "72.5 kg" and "85 kg", and no guide line is drawn besides the baseline

#### Scenario: Axis start is strictly below the lowest average
- **WHEN** the lowest average weight of an exercise is exactly 60 kg
- **THEN** the weight axis starts at 55 kg, not 60 kg
- **WHEN** the lowest average weight of an exercise is 61.25 kg
- **THEN** the weight axis starts at 60 kg

#### Scenario: Axis starts at zero
- **WHEN** the lowest average weight of an exercise is 3 kg, 5 kg or 0 kg
- **THEN** the weight axis starts at 0 kg, never below it

#### Scenario: Axis top is the next multiple of 5
- **WHEN** the heaviest recorded weight of an exercise is 53.75 kg and its lowest average is 20 kg
- **THEN** the weight axis runs from 15 kg to 55 kg and is labelled "15 kg", "35 kg" and "55 kg"
- **WHEN** the heaviest recorded weight of an exercise is exactly 50 kg
- **THEN** the weight axis tops out at 55 kg, not 50 kg

#### Scenario: All weights are zero
- **WHEN** every recorded weight of an exercise is 0
- **THEN** the graph is still shown, with the axis running from 0 kg to 5 kg (labelled "0 kg", "2.5 kg" and "5 kg") and both lines on the baseline

#### Scenario: Older session opened
- **WHEN** the user opens a session that is not the newest one of the exercise
- **THEN** the graph's lines pass through every session of the chain inside its window, including the newer ones, and only the opened session's points are drawn as dots, bigger, in their line's colour, with no vertical line

#### Scenario: Opened session has no sets of the exercise
- **WHEN** the opened session recorded no sets of an exercise that several other sessions did
- **THEN** that exercise's graph draws both lines through all its sessions, with no dots while no tooltip is open

#### Scenario: Solid and dotted lines
- **WHEN** flexible match is selected and an exercise was tracked with other settings before the opened session's
- **THEN** on both lines the parts touching a session with other settings are dotted, and the parts between two sessions with the opened session's settings are solid, even when those two belong to different plan versions

#### Scenario: No history
- **WHEN** an exercise has no recorded sets in the chain
- **THEN** its entry shows "No recorded weights yet" and no graph

#### Scenario: Tapping a dot shows its weight
- **WHEN** the user taps right on a point of a session whose average is 40 kg and heaviest weight is 80 kg, so its points are far apart
- **THEN** that session's two dots are drawn, one tooltip showing "Heaviest" and "80 kg" opens right above its red point and one showing "Average" and "40 kg" opens right below its blue point
- **WHEN** the user instead taps the plot area away from both lines, at a horizontal position nearer to that session than to any other
- **THEN** the same dots and tooltips appear, at the session's points and not at the tap

#### Scenario: Only the horizontal position counts
- **WHEN** the user taps the red line, the blue line, or empty space of a graph's plot area at the same horizontal position, at any height
- **THEN** the same session is selected and the same tooltips open each time

#### Scenario: Taps outside the plot area
- **WHEN** no tooltip is open and the user taps a graph's weight labels, date labels, legend or title
- **THEN** no session is selected and no tooltip opens

#### Scenario: Selected session's dots appear
- **WHEN** the user taps a graph's plot area and a session's tooltips open
- **THEN** that session's two points are drawn as dots in their line's colours (bigger when it is the opened session), and no other session of that graph has dots except the opened session
- **WHEN** the tooltips close or another session of the graph is selected
- **THEN** the first session's dots disappear, unless it is the opened session, and in the second case the newly selected session's dots appear

#### Scenario: Dots too close to tap separately
- **WHEN** the selected session's average is 62.5 kg and heaviest weight is 65 kg, and its two points are less than 24 px apart
- **THEN** both dots are drawn and the two tooltips are stacked, one showing "Heaviest" and "65 kg" above one showing "Average" and "62.5 kg", right above the red point, or right below the blue point when there is no room above

#### Scenario: Tooltips never overlap or hide a dot
- **WHEN** the selected session's points are 24 px or more apart but its two tooltips, placed separately, would overlap each other or one would cover the session's other dot (e.g. its red point is near the top of the plot, so the heaviest tooltip has to go below it, onto the blue dot)
- **THEN** the two tooltips are stacked as for close points

#### Scenario: Tooltips stay in the plot area
- **WHEN** the selected session is the first or last session of the graph, or its points are near the top or bottom of the plot
- **THEN** its tooltips are drawn entirely inside the plot area, not over the axis labels or outside the graph, with the heaviest one still above the average one

#### Scenario: Closing the tooltips
- **WHEN** a graph's tooltips are open and the user taps its plot area again, at any height, nearest to the same session
- **THEN** that graph's tooltips close
- **WHEN** a graph's tooltips are open and the user taps its card outside the plot area, such as its title, legend or axis labels
- **THEN** that graph's tooltips close and other graphs' open tooltips stay open
- **WHEN** tooltips are open on one or more graphs and the user taps the list outside every card
- **THEN** the tooltips of every graph close

#### Scenario: Switching tooltips
- **WHEN** a graph's tooltips are open and the user taps its plot area nearest to another session
- **THEN** that graph's tooltips move to the tapped session, so the graph shows only one session's tooltips

#### Scenario: Tooltips on several graphs
- **WHEN** a graph's tooltips are open and the user taps the plot area of another graph of the list
- **THEN** the other graph's tooltips open and the first graph's stay open

#### Scenario: Dragging the selection
- **WHEN** a graph's tooltips are open and the user drags horizontally, starting anywhere in its plot area
- **THEN** as the finger moves, the selection moves to the session horizontally nearest to it, with its dots and tooltips, the tabs do not switch, and the session selected when the finger lifts stays selected

#### Scenario: Dragging with no tooltips open
- **WHEN** a graph has no tooltips open and the user drags horizontally, starting anywhere in its plot area
- **THEN** the tooltips of the session nearest to the finger open once the drag starts, follow the finger to the nearest session as it moves, the tabs do not switch, and the session selected when the finger lifts stays selected

#### Scenario: Dragging from far from the selection
- **WHEN** a graph's tooltips are open on one session and the user starts a horizontal drag in its plot area nearest to another session
- **THEN** the selection moves to the session nearest to the finger and follows it, instead of staying on the first session

#### Scenario: Scrolling over a graph
- **WHEN** the user drags vertically on a graph, including its plot area
- **THEN** the list of graphs scrolls

#### Scenario: Swiping on a graph
- **WHEN** the user drags horizontally, starting in the plot area of a graph that is not dense
- **THEN** the Graphs tab stays selected and the pages do not slide
- **WHEN** the user drags horizontally starting elsewhere on the Graphs tab, such as the match control row, the period controls, a card's title, a graph's axis labels, the plot area of a dense graph or the space between cards
- **THEN** the pages slide to Replay as before

#### Scenario: Strict when the screen opens
- **WHEN** the user opens a session's Graphs tab, even after selecting Flexible on an earlier visit
- **THEN** Strict is selected and every graph plots only sessions with the opened session's settings

#### Scenario: Only the opened session's settings
- **WHEN** an exercise was tracked with other settings at up to 100 kg and with the opened session's settings at 60 to 70 kg, and Strict is selected
- **THEN** its graph plots only the sessions with the opened session's settings, whatever their plan version, and its axis, date labels and cuts come from those sessions only
- **WHEN** the user selects Flexible
- **THEN** every session of the chain in the window is plotted

#### Scenario: The match applies to every graph
- **WHEN** the session has three exercises and the user selects Flexible
- **THEN** all three graphs plot every session of the chain

#### Scenario: No sets with these settings
- **WHEN** Strict is selected and an exercise has recorded sets in the chain but none with the opened session's settings
- **THEN** its entry shows a message instead of a graph
- **WHEN** an exercise has no recorded sets anywhere in the chain
- **THEN** its entry shows "No recorded weights yet" in either mode

#### Scenario: Changing the match closes tooltips
- **WHEN** tooltips are open on one or more graphs and the user changes the exercise match
- **THEN** every graph's tooltips close

### Requirement: Graph time axis
A graph's x axis SHALL be linear in time: each plotted session SHALL be placed at a horizontal position proportional to its start time, the oldest at the left end of the plot area and the newest at the right end, except where a long pause is cut. The graph SHALL be labelled with the dates of its first and last plotted session. Sessions that all started at the same instant SHALL be placed in the middle of the plot area.

#### Scenario: Sessions are placed by date
- **WHEN** an exercise has sessions on days 0, 1, 2 and 10 and none of the gaps is cut
- **THEN** the first three sessions' points are close together at the left of the plot area and the fourth is at its right end, and the horizontal distance between any two points is proportional to the time between those sessions

#### Scenario: Date labels
- **WHEN** a graph plots sessions from 3 March to 28 June
- **THEN** the left date label shows 3 March and the right one shows 28 June, whatever the period chosen in the period controls

#### Scenario: Sessions at the same instant
- **WHEN** a graph plots two sessions that started at the same instant
- **THEN** their points are in the middle of the plot area

#### Scenario: Sessions close in time
- **WHEN** two sessions of the exercise started a few hours apart and the user taps the plot area nearer to one of them
- **THEN** the nearer session is selected
- **WHEN** the tap is exactly as near to both
- **THEN** the more recent one is selected

### Requirement: Long pauses are cut
Gaps between consecutive plotted sessions SHALL be measured in days; the typical gap is their median. A gap longer than the larger of the chosen minimum cut (14 days by default, see "Graphs period controls") and four typical gaps SHALL be a cut: it SHALL be drawn as wide as one typical gap, with a vertical dotted gray line across the full height of the plot area in the middle of it. Cuts SHALL be computed on the sessions actually plotted, after the graph's window and the exercise match, and a dense graph SHALL have none.

#### Scenario: Pause after a weekly rhythm
- **WHEN** an exercise was trained every 7 days and then not for 90 days
- **THEN** the 90-day gap is drawn 7 days wide, a vertical dotted gray line crosses the plot area in the middle of it, and the sessions on both sides keep their normal spacing

#### Scenario: Shorter break is not cut
- **WHEN** an exercise was trained every 7 days with one gap of 21 days
- **THEN** that gap is drawn at its true width and no gray line is drawn

#### Scenario: Frequent trainer
- **WHEN** an exercise was trained every 2 days and has one gap of 10 days, with the minimum cut at 14 days
- **THEN** that gap is not cut, because it is not longer than 14 days
- **WHEN** it has one gap of 40 days instead
- **THEN** that gap is cut and drawn 2 days wide

#### Scenario: Minimum cut chosen
- **WHEN** an exercise was trained every 2 days and has one gap of 10 days, and the user sets the minimum cut to 7 days
- **THEN** that gap is cut and drawn 2 days wide, because it is longer than both 7 days and four typical gaps (8 days)
- **WHEN** the user sets the minimum cut to 14 days again
- **THEN** the gap is drawn at its true width and no gray line is drawn

#### Scenario: Sessions only hours apart
- **WHEN** most gaps between the plotted sessions are a few hours, so their median is under a day
- **THEN** the typical gap is that median, a gap of 5 days is not cut, because it is not longer than the 14-day minimum cut, and a gap of 20 days is cut and drawn as wide as the median gap

#### Scenario: Infrequent trainer
- **WHEN** an exercise was trained roughly every 40 days
- **THEN** no gap is cut and no gray line is drawn

#### Scenario: Too few sessions to cut
- **WHEN** a graph plots three sessions or fewer
- **THEN** no gap is cut, whatever the gaps

#### Scenario: The lines cross a cut
- **WHEN** a gap is cut
- **THEN** both lines still join the sessions on either side of it, solid or dotted by the exercise-settings rule, and the gray line does not replace them

#### Scenario: Cuts follow the filters
- **WHEN** the user changes the exercise match, or changes the budget or the minimum cut, so that a long gap is no longer between two plotted sessions or a cut, or becomes one
- **THEN** the cuts of every graph are recomputed from the sessions now plotted

### Requirement: Selected session's date
While a session's tooltips are open on a graph, the graph SHALL also show that session's start date, in its local calendar day and in the same format as the first and last date labels. The date SHALL sit on the x axis between the first and last date labels, centred under the session and kept inside the plot area's horizontal extent, joined by a vertical line to the higher of the session's two points. The line SHALL be drawn under the tooltips. A first or last date label that the date would overlap SHALL be hidden while the date is shown.

#### Scenario: Date and connector
- **WHEN** the user taps a session of 3 March 2026 on a graph
- **THEN** that date, in the same format as the first and last date labels, appears on the x axis under that session, with a vertical line from it up through the session's blue and red points, and the Heaviest and Average tooltips are drawn over that line

#### Scenario: Near an edge
- **WHEN** the selected session is the first or the last one of the graph
- **THEN** the date stays inside the plot area's horizontal extent and the edge date label it would overlap is hidden

#### Scenario: Following the selection
- **WHEN** the selection moves to another session by a tap or a drag
- **THEN** the date and its line move with it, and when the tooltips close the date, its line and any hidden edge label are back as before

### Requirement: Graphs period controls
Above the graph list, below the "Exercise match" control, the Graphs view SHALL show two controls: a budget control with the options 1, 2, 3, 6 and 12 months, and a minimum-cut control with the options 7, 14, 30 and 60 days. Whenever the Graphs view is opened the budget SHALL be 6 months and the minimum cut 14 days, whatever was chosen on an earlier visit. The budget SHALL set the width of every graph's window (see "Graph sliding window"), in addition to the exercise match, and the minimum cut SHALL set the shortest pause that can be cut (see "Long pauses are cut"). Changing either control SHALL close the tooltips of every graph. The controls and the exercise match SHALL NOT change one another's value.

#### Scenario: Defaults when the view opens
- **WHEN** the user opens a session's Graphs tab, even after choosing 2 months and 60 days on an earlier visit
- **THEN** the budget is 6 months and the minimum cut is 14 days

#### Scenario: Budget limits the graphs
- **WHEN** the budget is 2 months
- **THEN** every graph plots only the sessions inside its own two-month window, and its axis, date labels and cuts are computed from those sessions only

#### Scenario: Whole last day is included
- **WHEN** a session of the exercise started at 23:30 local time on the last day of the graph's window
- **THEN** it is plotted

#### Scenario: Nothing in the window
- **WHEN** an exercise has recorded sets in the chain but none inside its window and flexible match is selected
- **THEN** its entry shows "No recorded weights in this period" and no graph
- **WHEN** strict match is selected and no session with the opened session's settings has recorded sets inside the window
- **THEN** its entry shows "No recorded weights with these settings in this period" and no graph

#### Scenario: Controls close tooltips
- **WHEN** tooltips are open on one or more graphs and the user changes the budget or the minimum cut
- **THEN** the tooltips of every graph close

#### Scenario: Controls are independent
- **WHEN** the user changes the budget, then selects Flexible and Strict again
- **THEN** the minimum cut and the exercise match are as before the budget change, and the budget is as the user left it

### Requirement: Graph sliding window
Each graph SHALL have its own window, exactly as many calendar months wide as the budget, that always contains the opened session's day. The window SHALL start centred on the opened session, from half the budget before it to half the budget after it, and then slide back in time as a whole, keeping its width, until its last day is the local day of a session of the graph's exercise; it SHALL stop at the opened session's day when none is found before then. That is, its last day SHALL be the local day of the latest completed session of the plan's chain, in which the exercise has a recorded set, that started after the opened session and no later than half the budget after it, or the opened session's day when there is no such session, and its first day SHALL be the budget earlier than its last day. The window of a graph SHALL NOT depend on the exercise match, on the minimum cut, on any other graph or on any earlier visit; windows of different graphs MAY differ.

#### Scenario: Newest session opened
- **WHEN** the opened session is the latest of its chain, on 15 October 2026, and the budget is 6 months
- **THEN** the window is 15 April 2026 to 15 October 2026

#### Scenario: Window slides back to a later session
- **WHEN** the opened session is on 15 June 2026, the budget is 6 months and the exercise's later sessions are on 1 July and 20 August 2026
- **THEN** the window is 20 February 2026 to 20 August 2026, still six months wide

#### Scenario: Later sessions too far away
- **WHEN** the opened session is on 15 June 2026, the budget is 6 months and the exercise's next session is on 1 November 2026
- **THEN** the window is 15 December 2025 to 15 June 2026

#### Scenario: Later session within reach but another beyond it
- **WHEN** the opened session is on 15 June 2026, the budget is 6 months and the exercise's later sessions are on 1 July 2026 and 1 November 2026
- **THEN** the window is 1 January 2026 to 1 July 2026

#### Scenario: Budget sets the width
- **WHEN** the opened session is on 15 June 2026, the exercise's later sessions are on 1 July and 20 August 2026, and the budget is 2 months
- **THEN** the window is 1 May 2026 to 1 July 2026, because 20 August is more than one month after the opened session

#### Scenario: Each graph has its own window
- **WHEN** the opened session is on 15 June 2026, the budget is 6 months, one exercise was last trained on 20 August 2026 and another on 1 July 2026
- **THEN** the first graph's window is 20 February to 20 August 2026 and the second's is 1 January to 1 July 2026

#### Scenario: Sessions without the exercise do not stop the slide
- **WHEN** the chain has a session on 20 August 2026 that recorded no set of the exercise, and the exercise's latest session within reach is on 1 July 2026
- **THEN** the exercise's window ends on 1 July 2026

#### Scenario: Window is recomputed on every visit
- **WHEN** the user changes the budget, leaves the session and opens its Graphs tab again
- **THEN** the windows are those of the default budget again

#### Scenario: The match does not move the window
- **WHEN** the user selects Flexible and then Strict again
- **THEN** every graph's window does not change

### Requirement: Graphs need two sessions
When exactly one session of an exercise is plotted, after the graph's window and the exercise match, the exercise's entry SHALL show "Not enough data" and no graph. An exercise with two or more plotted sessions SHALL show its graph, and an exercise with none SHALL show the message that its own scenario describes.

#### Scenario: One session in the window
- **WHEN** an exercise has recorded sets in a single session inside its window
- **THEN** its entry shows "Not enough data" and no graph

#### Scenario: One session with these settings
- **WHEN** an exercise has several sessions in its window but only one with the opened session's settings, and strict match is selected
- **THEN** its entry shows "Not enough data" and no graph
- **WHEN** flexible match is selected
- **THEN** its graph is shown

#### Scenario: Two sessions make a graph
- **WHEN** an exercise has two sessions in its window
- **THEN** its graph is shown with both sessions

#### Scenario: A larger budget brings a graph
- **WHEN** an exercise has one session inside its 1-month window and another one 3 months earlier, and the user chooses 6 months
- **THEN** the entry that showed "Not enough data" now shows a graph with both sessions

### Requirement: Dense graphs
A graph that plots more than 40 sessions SHALL be dense. A dense graph SHALL draw only the weight axis, the legend, the first and last date labels, both lines (solid and dotted by exercise settings as in any graph) at their chronological positions with no cuts, the opened session's dots, and a caption reading "More than 40 sessions: choose a shorter period for details". It SHALL have no tooltips, no selection and no touch handling. Whether a graph is dense SHALL be decided for each graph from the sessions actually plotted, after the graph's window and the exercise match.

#### Scenario: Forty sessions are not dense
- **WHEN** a graph plots exactly 40 sessions
- **THEN** it behaves as a normal graph, with tooltips and cuts

#### Scenario: Forty-one sessions are dense
- **WHEN** a graph plots 41 sessions
- **THEN** it shows the axis, legend, date labels, both lines, the opened session's dots and the caption, and nothing else

#### Scenario: Dense graph ignores touches
- **WHEN** the user taps or drags horizontally on a dense graph's plot area
- **THEN** no session is selected, no tooltip opens, and a horizontal drag slides the pages to Replay as it does anywhere else outside a normal graph's plot area

#### Scenario: Vertical drag over a dense graph
- **WHEN** the user drags vertically on a dense graph
- **THEN** the list of graphs scrolls

#### Scenario: Shortening the period
- **WHEN** the user chooses a smaller budget so a dense graph plots 40 sessions or fewer
- **THEN** it becomes a normal graph, without the caption, with cuts where they apply

#### Scenario: Graphs are decided separately
- **WHEN** one exercise has 60 sessions in the range and another has 12
- **THEN** the first graph is dense and the second is a normal graph

#### Scenario: Opened session in a dense graph
- **WHEN** a dense graph plots the opened session
- **THEN** its points are drawn as bigger dots in their line's colour, as in a normal graph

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

### Requirement: Session dates follow the local timezone
Every date and time shown for a session SHALL be in the device's local timezone, so the Progress calendar, the day screen title, the start time on its card, the session detail header and Home's "Last tracked" line SHALL agree on the same local date.

#### Scenario: Session started just after midnight
- **WHEN** on a device in UTC+1 the user starts a session at 00:30 on 29 October and completes it
- **THEN** 29 October is highlighted on the calendar, opening it shows that session with 29 October in its header, and Home shows "Last tracked 29 Oct"

#### Scenario: Day screen title and card agree
- **WHEN** the day screen lists a session started at 00:30 local time
- **THEN** the screen's title is that session's local date and its card shows 00:30

#### Scenario: Earlier sessions regrouped
- **WHEN** a session was recorded at 00:30 local time before this change and appeared on the previous day
- **THEN** it now appears on its local day, with no data migration

### Requirement: Close view chain
Every plan view screen SHALL show a close (X) control in the app bar. Using it SHALL remove from the navigation stack all consecutive plan view screens at the top of the stack, and only those, so the user lands on the screen that opened the first view of the chain. Screens beneath that point SHALL stay on the stack unchanged.

#### Scenario: Closing a chain of views opened from the home list
- **WHEN** the user opened a plan's view from the home list, followed the parent link twice (three view screens on the stack), and uses the close control
- **THEN** all three view screens are removed and the home list is shown

#### Scenario: Closing a chain opened from a session
- **WHEN** the user opened a view from a session detail screen, followed the parent link once, and uses the close control
- **THEN** both view screens are removed and the session detail screen is shown, not the screen beneath it

#### Scenario: Single view screen
- **WHEN** only one view screen is on top of the stack and the user uses the close control
- **THEN** that screen is removed and the previous screen is shown

#### Scenario: Back is unaffected
- **WHEN** the user uses Back on a view screen within a chain
- **THEN** only that one view screen is removed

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

### Requirement: Graphs wait for the session in progress
For the session in progress, the Graphs tab SHALL stay in the tab bar and remain reachable by tap and swipe. Instead of the match control, period controls and graphs, it SHALL show only the message "Graphs are available once the session is complete". Once the session is completed and opened from Progress, its Graphs tab SHALL behave as for any completed session.

#### Scenario: Graphs placeholder
- **WHEN** the user opens the session in progress from the Resume card and selects the Graphs tab
- **THEN** only "Graphs are available once the session is complete" is shown, with no graph, match control or period control

#### Scenario: Replay draft survives the Graphs tab
- **WHEN** the user edits a set of the session in progress in Replay, switches to Graphs and back without saving
- **THEN** the unsaved edit is still in the Replay draft

### Requirement: Calendar days take their workout's colour
On the Progress calendar, a highlighted day with exactly one completed session SHALL be filled with the colour of that session's plan chain: the palette colour at its colour slot modulo the palette size. A day with two or more completed sessions SHALL keep the app's accent fill, whichever chains they belong to. The palette SHALL hold 5 colours, distinct from one another and from the accent, each light enough that the day number, shown dark on a plan colour (white on the accent), is readable in light and dark themes. Nothing else SHALL change: today's mark, tapping, and the date-picker calendar stay as they are.

#### Scenario: Single-session day in its chain colour
- **WHEN** the only session of 3 March belongs to a chain with slot 2
- **THEN** 3 March is filled with the palette's third colour, with a dark day number

#### Scenario: Multi-session day keeps the accent
- **WHEN** two sessions started on 4 March, both of the same chain
- **THEN** 4 March is filled with the accent colour

#### Scenario: Palette cycles
- **WHEN** the only session of a day belongs to a chain with slot 6
- **THEN** that day is filled with the palette's second colour, like a chain with slot 1

#### Scenario: Archived chains keep their colour
- **WHEN** the only session of a day belongs to a deleted (hidden) plan's chain
- **THEN** the day is filled with that chain's colour, not the accent

#### Scenario: Colour follows edits
- **WHEN** a plan is modified as a clone after sessions were recorded on its earlier version
- **THEN** single-session days of both versions show the same colour, which matches the plan's home card

### Requirement: Graphs view does not delay opening a session
Opening a session SHALL NOT build the Graphs view while the screen is still sliding in, unless the user selects the Graphs tab first. The Graphs view SHALL be built once the screen has arrived, so that selecting or swiping to the tab afterwards shows the graphs with no empty page.

#### Scenario: Session opens on Replay
- **WHEN** the user opens a completed session
- **THEN** Replay is shown and the graphs are built only after the screen has arrived

#### Scenario: Graphs selected before the screen has arrived
- **WHEN** the user selects the Graphs tab while the screen is still sliding in
- **THEN** the graphs are shown at once

#### Scenario: Swiping to Graphs
- **WHEN** the screen has arrived and the user drags from Replay towards Graphs
- **THEN** the graphs are visible as the page comes in

#### Scenario: Opened with no transition
- **WHEN** a session screen is opened by a link, with no slide
- **THEN** the graphs are still built shortly after

### Requirement: Exercise match modes
An exercise's settings are its sets, reps, RIR target and rest in the plan version a session was tracked on. The "Exercise match" control SHALL offer "Strict" and "Flexible", and SHALL be on Strict whenever the screen is opened. Strict SHALL plot, from every version of the chain, only what was recorded with all four settings equal to the opened session's. Flexible SHALL plot every recorded session of the exercise in the chain. Changing it SHALL close the tooltips of every graph.

#### Scenario: Strict is the default
- **WHEN** the user opens a session's Graphs tab, even after choosing Flexible on an earlier visit
- **THEN** Strict is selected

#### Scenario: Unchanged exercise of an edited plan
- **WHEN** a plan was edited by changing only its Row exercise, Bench was tracked before and after, and a later session is opened with Strict selected
- **THEN** the Bench graph plots the sessions of both versions, joined by solid lines

#### Scenario: One setting differs
- **WHEN** older sessions of an exercise had the same sets, reps and rest but a RIR of 2, the opened session has a RIR of 1, and Strict is selected
- **THEN** the older sessions are not plotted
- **WHEN** the user selects Flexible
- **THEN** they are plotted, joined by dotted lines

#### Scenario: Same exercise twice in a plan
- **WHEN** a plan holds an exercise twice with different settings and Strict is selected
- **THEN** each of its two graphs plots only the sets recorded with its own settings
- **WHEN** Flexible is selected
- **THEN** each graph plots one point per session from all the exercise's sets, drawn as not matching

### Requirement: Graph settings line
Each graph's card SHALL show, under the exercise name, the settings as "<n> sets · <n> reps · RIR <n> · rest <n> s". It SHALL show the opened session's settings while no session is selected, and the selected session's while its tooltips are open, with each value that differs from the opened session's highlighted. It SHALL be shown also when the card has a message instead of a graph.

#### Scenario: At rest
- **WHEN** the Graphs tab is shown and nothing is selected
- **THEN** each card shows the opened session's settings for its exercise, with nothing highlighted

#### Scenario: Selecting a session with other settings
- **WHEN** the user selects a session that had 8 reps while the opened session has 10, the rest being equal
- **THEN** the line shows "8 reps" highlighted and the other values plain
- **WHEN** the tooltips close
- **THEN** the line shows the opened session's settings again

#### Scenario: Dense graph
- **WHEN** a graph is dense
- **THEN** its line keeps showing the opened session's settings
