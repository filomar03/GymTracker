# progress-and-navigation Specification

## Purpose

Defines the app's screens and navigation as implemented: plan creation, edit and view (including reactivation of archived plans), and, as they are built, the progress calendar, day and session detail screens. The normative product spec is `guidelines/SPEC-LLM.md`.

## Requirements

### Requirement: Create screen form
The plan creation screen SHALL present a title field and an editable exercise list in which each exercise has fields for name, tips, sets, reps, and rest. The screen SHALL provide a control to add an exercise and a control to remove an individual exercise, and SHALL start with one empty exercise row.

#### Scenario: Screen starts with one empty exercise
- **WHEN** the create screen is opened
- **THEN** it shows a blank title field and exactly one empty exercise row

#### Scenario: Exercises can be added and removed
- **WHEN** the user taps the add-exercise control and then removes one row
- **THEN** the list reflects both changes, with the remaining rows keeping their fields and their relative order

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
Saving SHALL be rejected with a visible message and no plan persisted when the title is blank, an exercise has a blank name, sets or reps are not a positive integer, or rest is negative. The create screen SHALL require at least one exercise before saving.

#### Scenario: Blank title is rejected
- **WHEN** the user saves with a blank title
- **THEN** no plan is created and the user sees a message that the plan needs a title

#### Scenario: Invalid exercise values are rejected
- **WHEN** the user saves with an exercise whose sets are not a positive integer
- **THEN** no plan is created and the user sees a message naming that exercise's problem

#### Scenario: Empty exercise list is rejected
- **WHEN** the user saves with no exercises in the list
- **THEN** no plan is created and the user is told that at least one exercise is required

### Requirement: Edit screen form
The plan edit screen SHALL load the plan identified by the route and present the same form as the create screen — a title field and an editable exercise list with name, tips, sets, reps, and rest per exercise, add and remove controls, and drag reordering — prefilled with the plan's current title and exercises in their stored order.

#### Scenario: Form is prefilled
- **WHEN** the user opens the edit screen for an active plan
- **THEN** the title field shows the plan's title and the list shows its exercises in order with their name, tips, sets, reps, and rest

#### Scenario: Exercises can be reordered by dragging
- **WHEN** the user drags an exercise to another position in the edit screen's list
- **THEN** the exercise appears at the dropped position and the other exercises shift accordingly

### Requirement: Edit screen save
Saving from the edit screen SHALL apply the edited title and exercise list (in displayed order) to the plan per the modify-as-clone rule and SHALL then return the user to the previous screen. When the exercise list changed, the saved plan is a clone that becomes the active tail and the original is hidden; when only the title changed, the plan is updated in place with no clone.

#### Scenario: Exercise change saves as a clone
- **WHEN** the user changes the exercises or their order and saves
- **THEN** a clone with the edited list is the active plan, the original is hidden, and the home screen shows the clone

#### Scenario: Title-only change saves in place
- **WHEN** the user changes only the title and saves
- **THEN** the same plan keeps its identity with the new title and no clone is created

### Requirement: Edit screen validation and availability
Saving from the edit screen SHALL be rejected with a visible message and no change persisted under the same rules as the create screen (blank title, blank exercise name, non-positive-integer sets or reps, negative rest, empty exercise list). A plan that does not exist or is not the active tail SHALL NOT be editable: the screen SHALL show a message instead of the form.

#### Scenario: Invalid values are rejected
- **WHEN** the user clears the title and saves
- **THEN** the plan is unchanged and the user sees a message that the plan needs a title

#### Scenario: Archived plan is not editable
- **WHEN** the edit route is opened for a plan that is archived or missing
- **THEN** a message says the plan cannot be edited and no form is shown

### Requirement: View screen content
The plan view screen SHALL load the plan identified by the route and show, read-only, the plan title, a link under the title to the plan's parent when the plan has one (whether the parent is active or archived), and one exercise block per exercise in the plan's order. Each block SHALL show the exercise name, tips (when present), sets, reps, and rest. Any plan version, active or archived, SHALL be viewable. When no plan exists for the route, the screen SHALL show a not-found message.

#### Scenario: Plan content is shown in order
- **WHEN** the user opens the view screen for a plan with three exercises
- **THEN** the title and three exercise blocks are shown in the plan's order, each with name, tips, sets, reps, and rest, and no field is editable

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
When the viewed plan is archived, the view screen SHALL offer a reactivate control for that plan. Using it SHALL ask the user to confirm; on confirmation the viewed plan SHALL be reactivated (a clone of it becomes the chain's active tail) and the user SHALL be returned to the previous screen. Cancelling SHALL change nothing. When the viewed plan is active, no reactivate control SHALL be shown, regardless of its parent.

#### Scenario: Reactivating the viewed archived plan
- **WHEN** the viewed plan is archived and the user uses the reactivate control and confirms
- **THEN** a clone of the viewed plan becomes the active plan of the chain, the previous screen is shown, and the home screen lists the clone instead of the former active plan

#### Scenario: Cancelling reactivation
- **WHEN** the user uses the reactivate control and cancels the confirmation
- **THEN** no plan is created or hidden

#### Scenario: No control on an active plan
- **WHEN** the viewed plan is active, whether or not its parent is archived
- **THEN** no reactivate control is shown

### Requirement: Progress calendar navigation
The Progress tab SHALL show a month/year picker above the month calendar, starting at the current month. The picker SHALL let the user step to the previous or next month, step to the previous or next year independently of the month, and return to the current month with one control. The calendar SHALL show every day of the selected month as a circle in a week grid (weeks starting on Monday), mark today's date, and highlight the days on which at least one session started. The calendar SHALL reflect sessions recorded or deleted elsewhere whenever the tab is shown again.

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
The day screen SHALL be titled with its date and SHALL list the sessions that started on that date, oldest first, as cards showing the workout title, the start time, and the duration; a session still in progress SHALL show that it is in progress instead of a duration. Sessions of archived plan versions SHALL be listed too. Tapping a card SHALL open that session's detail screen. When the day screen is opened for a date with exactly one session, it SHALL show that session's detail screen instead; when the date has no sessions, it SHALL say so.

#### Scenario: Cards for each session
- **WHEN** the day screen shows a date with two completed sessions
- **THEN** two cards are listed, oldest first, each with the workout title, start time, and duration

#### Scenario: In-progress session card
- **WHEN** one of the day's sessions is still in progress
- **THEN** its card shows that it is in progress instead of a duration

#### Scenario: Empty day
- **WHEN** the day screen is opened for a date with no sessions
- **THEN** a message says there are no sessions on that day

### Requirement: Session detail tabs
The session detail screen SHALL show the session's workout title and date and a top tab bar with exactly two views, Replay and Graphs. Replay SHALL be selected when the screen opens, and selecting a tab SHALL switch the content below it without leaving the screen. For an unknown session id the screen SHALL say the session was not found.

#### Scenario: Opens on Replay
- **WHEN** the user opens a session from the calendar or the day screen
- **THEN** the screen shows the workout title and date, a tab bar with "Replay" and "Graphs", and the Replay view selected

#### Scenario: Switching tabs
- **WHEN** the user selects the Graphs tab and then Replay again
- **THEN** the corresponding view is shown each time and the session being viewed does not change

#### Scenario: Unknown session
- **WHEN** the screen is opened for a session id that does not exist
- **THEN** a "Session not found" message is shown and no tab bar is needed

### Requirement: Replay view
The Replay view SHALL list the session's exercises in plan order as read-only cards. Each card SHALL show the exercise name, one line per set with the recorded reps and the weight in kg (up to 3 decimals, 0 shown as "0 kg"), and, at the bottom of the card, the recorded feedback when there is any. The view SHALL work for completed and in-progress sessions and for sessions of archived plan versions.

#### Scenario: Recorded values shown
- **WHEN** a session whose exercise has two sets recorded as 8 reps at 60 and 6 reps at 62.5 is opened
- **THEN** the exercise card lists "Set 1" with 8 reps and "60 kg", and "Set 2" with 6 reps and "62.5 kg"

#### Scenario: Zero weight
- **WHEN** a set of the session has a weight of 0
- **THEN** its weight is shown as "0 kg"

#### Scenario: Feedback shown
- **WHEN** an exercise of the session has feedback
- **THEN** the feedback text is shown at the bottom of its card, below the sets, and nothing is shown there when it has none

### Requirement: Editing a session in Replay
The Replay view SHALL offer an Edit action that makes each set's reps, each set's weight (labelled in kg), and each exercise's feedback editable. Saving SHALL write the changed values to the session and return the view to read-only showing them; cancelling SHALL discard all changes. Reps SHALL be whole numbers of at least 0 and weights numbers of at least 0; a blank or invalid entry SHALL block saving with a message. Clearing the feedback SHALL record no feedback. The session's completion state and end time SHALL NOT change.

#### Scenario: Edit and save
- **WHEN** the user taps Edit, changes the reps of one set and the feedback of one exercise, and taps Save
- **THEN** the view is read-only again showing the new values, and reopening the session shows them too

#### Scenario: Cancel discards
- **WHEN** the user taps Edit, changes a weight, and taps Cancel
- **THEN** the view is read-only again showing the original values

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

### Requirement: Graphs view
The Graphs view SHALL show, in plan order inside a vertically scrollable list, one graph per exercise of the session. Each graph SHALL plot, per session of the exercise across every version of the plan chain (including sessions newer than the opened one), oldest first, two lines: a blue line for the average weight of the session's sets and a red line for the heaviest, with a legend and a weight axis labelled in kg. The weight axis SHALL start at 0 kg, which is the graph's baseline, and nothing SHALL be drawn below it. A vertical line SHALL mark the opened session's position on every graph that has a point for it, in addition to (not replacing) that session's points, which keep the normal dot size. The red line SHALL be drawn slightly above the blue one so both stay visible where they coincide. The opened session's vertical line and its points SHALL be yellow, and the legend SHALL name yellow as the current session. Parts of either line between points of the session's own plan version SHALL be solid and all other parts dotted. An exercise with no recorded sets SHALL show "No recorded weights yet" instead of a graph. Scrolling over a graph SHALL scroll the list.

#### Scenario: One graph per exercise
- **WHEN** the Graphs tab of a session with three exercises is shown
- **THEN** three graphs are listed in plan order, each titled with its exercise name

#### Scenario: Average and heaviest lines
- **WHEN** a session of the exercise recorded sets at 60, 62.5 and 65
- **THEN** that session's point is at 62.5 on the blue line and at 65 on the red line, and the legend names blue as the average and red as the heaviest

#### Scenario: Zero weights count
- **WHEN** a session of the exercise recorded sets at 0 and 20
- **THEN** that session's point is at 10 on the blue line and at 20 on the red line

#### Scenario: Equal average and heaviest
- **WHEN** every set of a session of the exercise recorded the same weight
- **THEN** both lines are visible at that session, the red one just above the blue one

#### Scenario: Current session in the legend
- **WHEN** a graph has a point for the opened session
- **THEN** its vertical line and that session's points are yellow and the legend shows a yellow "Current session" entry
- **WHEN** a graph has no point for the opened session
- **THEN** it shows no yellow line and no "Current session" legend entry

#### Scenario: Axis starts at zero
- **WHEN** every recorded weight of an exercise is between 60 and 80 kg
- **THEN** the weight axis runs from 0 kg at the bottom of the plot to at least 80 kg at the top, and the lowest label is "0 kg"

#### Scenario: All weights are zero
- **WHEN** every recorded weight of an exercise is 0
- **THEN** the graph is still shown, with the axis starting at 0 kg and both lines on the baseline

#### Scenario: Older session opened
- **WHEN** the user opens a session that is not the newest one of the exercise
- **THEN** the graph plots a point for every session of the chain, including the newer ones, and a vertical line marks the opened session's position while its points remain drawn at normal size

#### Scenario: Opened session has no sets of the exercise
- **WHEN** the opened session recorded no sets of an exercise that other sessions did
- **THEN** that exercise's graph shows all its points and no vertical line

#### Scenario: Solid and dotted lines
- **WHEN** an exercise was also tracked on earlier versions of the plan
- **THEN** on both lines the points from earlier versions are joined by a dotted line, and the points from the session's own version are joined by a solid line

#### Scenario: No history
- **WHEN** an exercise has no recorded sets in the chain
- **THEN** its entry shows "No recorded weights yet" and no graph

#### Scenario: Scrolling over a graph
- **WHEN** the user drags vertically on a graph
- **THEN** the list of graphs scrolls
