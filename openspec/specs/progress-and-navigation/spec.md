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
The day screen SHALL be titled with its date and SHALL list the completed sessions that started on that date, oldest first, as cards showing the workout title, the start time, and the duration. Sessions of archived plan versions SHALL be listed too. Tapping a card SHALL open that session's detail screen. When the day screen is opened for a date with exactly one session, it SHALL show that session's detail screen instead; when the date has no sessions, it SHALL say so.

#### Scenario: Cards for each session
- **WHEN** the day screen shows a date with two completed sessions
- **THEN** two cards are listed, oldest first, each with the workout title, start time, and duration

#### Scenario: In-progress session card
- **WHEN** one of the day's sessions is still in progress
- **THEN** no card is listed for it

#### Scenario: Empty day
- **WHEN** the day screen is opened for a date with no sessions
- **THEN** a message says there are no sessions on that day

### Requirement: Session detail tabs
The session detail screen SHALL show the session's workout title and date and a top tab bar with exactly two views, Replay and Graphs. The workout title SHALL be presented as a link: tapping it SHALL open the view screen of the plan version the session belongs to, whether that version is active or archived. Replay SHALL be selected when the screen opens, and selecting a tab SHALL switch the content below it without leaving the screen. For an unknown session id the screen SHALL say the session was not found.

#### Scenario: Opens on Replay
- **WHEN** the user opens a session from the calendar or the day screen
- **THEN** the screen shows the workout title and date, a tab bar with "Replay" and "Graphs", and the Replay view selected

#### Scenario: Switching tabs
- **WHEN** the user selects the Graphs tab and then Replay again
- **THEN** the corresponding view is shown each time and the session being viewed does not change

#### Scenario: Unknown session
- **WHEN** the screen is opened for a session id that does not exist
- **THEN** a "Session not found" message is shown and no tab bar is needed

#### Scenario: Title opens the session's plan version
- **WHEN** the user taps the workout title of a session tracked on plan version P
- **THEN** the view screen of P is shown, with the Reactivate control when P is archived and without it when P is active; going back returns to the session

### Requirement: Replay view
The Replay view SHALL list the session's exercises in plan order as read-only cards. Each card SHALL show the exercise name, one line per set with the recorded reps and the weight in kg (up to 3 decimals, 0 shown as "0 kg"), and, at the bottom of the card, the recorded feedback when there is any. The view SHALL work for sessions of archived plan versions.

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
The Graphs view SHALL show, in plan order inside a vertically scrollable list, one graph per exercise of the session. Each graph SHALL plot, per session of the exercise across every version of the plan chain (including sessions newer than the opened one), oldest first, two lines: a blue line for the average weight of the session's sets and a red line for the heaviest, with a legend and a weight axis labelled in kg. The weight axis SHALL start at 0 kg, which is the graph's baseline, and nothing SHALL be drawn below it. The opened session SHALL be marked only by its points, which SHALL be drawn bigger than the other dots in the same colour as their line; no vertical line SHALL be drawn for it. The red line SHALL be drawn slightly above the blue one so both stay visible where they coincide. The legend SHALL name only the two lines and SHALL NOT have a current-session entry. Parts of either line between points of the session's own plan version SHALL be solid and all other parts dotted. An exercise with no recorded sets SHALL show "No recorded weights yet" instead of a graph. Tapping a dot SHALL open one tooltip with that dot's series and exact weight right next to it, the heaviest one above its dot and the average one below its dot. When the two dots of a session are too close to tap separately (less than 24 px apart), tapping either SHALL open both tooltips of that session, the heaviest one stacked above the average one. Tooltips SHALL be drawn entirely inside the plot area, the rectangle in which points can be plotted. They SHALL close when the same dot is tapped again (either dot when both are open), when anywhere else is tapped, or when another dot is tapped, which opens its tooltip instead, so at most one dot's tooltip, or one session's pair, is open across the list. Scrolling over a graph SHALL scroll the list. Above the list, a single switch labelled "Include other versions" SHALL apply to every graph; it SHALL be on whenever the screen is opened. While it is off, each graph SHALL plot only the sessions of the opened session's own plan version, with the axis and the date labels computed from those sessions only, and an exercise with recorded sets in the chain but none on that version SHALL show "No recorded weights on this version" instead of a graph. Changing the switch SHALL close any open tooltip.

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
- **THEN** that session's points are bigger than the other dots and keep their line's colour (not yellow), no vertical line is drawn, and the legend shows only "Average" and "Heaviest"
- **WHEN** a graph has no point for the opened session
- **THEN** it shows no bigger dots

#### Scenario: Axis starts at zero
- **WHEN** every recorded weight of an exercise is between 60 and 80 kg
- **THEN** the weight axis runs from 0 kg at the bottom of the plot to at least 80 kg at the top, and the lowest label is "0 kg"

#### Scenario: All weights are zero
- **WHEN** every recorded weight of an exercise is 0
- **THEN** the graph is still shown, with the axis starting at 0 kg and both lines on the baseline

#### Scenario: Older session opened
- **WHEN** the user opens a session that is not the newest one of the exercise
- **THEN** the graph plots a point for every session of the chain, including the newer ones, and the opened session's points are bigger, in their line's colour, with no vertical line

#### Scenario: Opened session has no sets of the exercise
- **WHEN** the opened session recorded no sets of an exercise that other sessions did
- **THEN** that exercise's graph shows all its points, none of them bigger

#### Scenario: Solid and dotted lines
- **WHEN** an exercise was also tracked on earlier versions of the plan
- **THEN** on both lines the points from earlier versions are joined by a dotted line, and the points from the session's own version are joined by a solid line

#### Scenario: No history
- **WHEN** an exercise has no recorded sets in the chain
- **THEN** its entry shows "No recorded weights yet" and no graph

#### Scenario: Tapping a dot shows its weight
- **WHEN** the user taps the blue dot of a session whose average is 40 kg and heaviest weight is 80 kg, so the dots are far apart
- **THEN** one tooltip showing "Average" and "40 kg" opens right below the blue dot, and no tooltip opens for the red dot
- **WHEN** the user taps the red dot of that session instead
- **THEN** one tooltip showing "Heaviest" and "80 kg" opens right above the red dot

#### Scenario: Dots too close to tap separately
- **WHEN** the user taps either dot of a session whose average is 62.5 kg and heaviest weight is 65 kg, and the two dots are less than 24 px apart
- **THEN** two tooltips open next to that session's dots: one showing "Heaviest" and "65 kg", stacked above one showing "Average" and "62.5 kg"

#### Scenario: Tooltips stay in the plot area
- **WHEN** the tapped dot belongs to the first or last session of the graph, or is near the top or bottom of the plot
- **THEN** its tooltip, or both tooltips of the session, are drawn entirely inside the plot area, not over the axis labels or outside the graph, with the heaviest one still above the average one

#### Scenario: Closing the tooltips
- **WHEN** a dot's tooltip is open and the user taps the same dot again (either dot when the session's two tooltips are open)
- **THEN** the open tooltips close
- **WHEN** tooltips are open and the user taps anywhere else, outside any dot
- **THEN** they close

#### Scenario: Switching tooltips
- **WHEN** a dot's tooltip is open and the user taps another dot, of the same or another session, in the same graph or in another graph of the list
- **THEN** the open tooltips close and the tapped dot's tooltip opens (both of its session's when its dots are too close to tap separately), so only one dot's tooltip or one session's pair is visible

#### Scenario: Scrolling over a graph
- **WHEN** the user drags vertically on a graph
- **THEN** the list of graphs scrolls

#### Scenario: Switch is on when the screen opens
- **WHEN** the user opens a session's Graphs tab, even after turning the switch off on an earlier visit
- **THEN** the "Include other versions" switch is on and every graph plots every session of the chain

#### Scenario: Only this version
- **WHEN** an exercise was tracked on an earlier version of the plan at up to 100 kg and on the opened session's version at 60 to 70 kg, and the user turns the switch off
- **THEN** its graph plots only the sessions of the opened session's version, all segments are solid, the axis tops out at 70 kg, the date labels are the first and last of those sessions, and the opened session's points are still bigger
- **WHEN** the user turns the switch back on
- **THEN** the earlier version's sessions are plotted again on dotted segments and the axis tops out at 100 kg

#### Scenario: Switch applies to every graph
- **WHEN** the session has three exercises and the user turns the switch off
- **THEN** all three graphs plot only the sessions of the opened session's version

#### Scenario: No sets on this version
- **WHEN** the switch is off and an exercise has recorded sets only on other versions of the chain
- **THEN** its entry shows "No recorded weights on this version" and no graph
- **WHEN** an exercise has no recorded sets anywhere in the chain
- **THEN** its entry shows "No recorded weights yet" whatever the switch's state

#### Scenario: Switching closes tooltips
- **WHEN** a dot's tooltip is open and the user changes the switch
- **THEN** the tooltip closes

### Requirement: Resume card is shared across all tab screens
While a session is in progress, a single Resume card SHALL be pinned directly above the tab bar on every screen inside the tabs: Workouts home, the Progress calendar and nested tab screens such as the Progress day screen. Like the tab bar, it SHALL stay in place when switching tabs. It SHALL NOT be shown on screens pushed over the tabs. Its appearance, tap (resume) and hold (in-progress choice) SHALL be unchanged.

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
- **WHEN** a session is in progress, the Progress day screen is open, and the user taps the Workouts tab, then the Progress tab, then goes back from the day screen to the calendar
- **THEN** the Resume card is shown at every step: on Workouts home, on the day screen again, and on the Progress calendar

#### Scenario: Card hidden over pushed screens
- **WHEN** a session is in progress and the user opens a screen pushed over the tabs (tracking, create, edit, plan view, session detail)
- **THEN** the Resume card is not shown on that screen

#### Scenario: Card updates after Complete or Discard
- **WHEN** the user completes or discards the in-progress session from the card's hold dialog
- **THEN** the card disappears from every tab screen without switching tabs

#### Scenario: Day screen updates after Complete or Discard from the card
- **WHEN** the day screen for today is open while a session started today is in progress, and the user completes or discards that session from the card's hold dialog
- **THEN** the day screen's list reloads in place: a completed session is now listed with its duration, and a discarded one leaves the list unchanged

### Requirement: Session in progress is hidden from Progress
A session that is not yet completed SHALL NOT be shown anywhere under Progress: the calendar SHALL NOT highlight a day because of it, tapping a day SHALL count only completed sessions (a day with only the session in progress is inert), the day screen SHALL NOT list it, no session detail (Replay or Graphs) SHALL be reachable for it, and the Graphs view SHALL NOT plot its values. Once it is completed it SHALL appear in all of these; once discarded it SHALL leave no trace. The Resume card SHALL remain the way to reach it meanwhile.

#### Scenario: Calendar ignores the session in progress
- **WHEN** a session started today is in progress and no completed session started today
- **THEN** today is not highlighted and tapping it does nothing

#### Scenario: Completing highlights the day
- **WHEN** the user completes that session from the tracking screen or from the Resume card's hold dialog
- **THEN** today is highlighted on the calendar, without switching tabs when completed from the card

#### Scenario: Graphs ignore the session in progress
- **WHEN** a session of the same plan chain is in progress and the user opens the Graphs tab of an older session
- **THEN** no point is drawn for the session in progress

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
The Replay view SHALL offer a Delete action next to Edit while it is read-only, and SHALL NOT show it while editing. Delete SHALL ask the user to confirm. On confirmation the session and all of its recorded data SHALL be deleted and the user SHALL be returned to the Progress calendar, whichever screen the session was opened from. Cancelling SHALL change nothing.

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
