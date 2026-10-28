# Spec Delta

## ADDED Requirements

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
The Replay view SHALL list the session's exercises in plan order as read-only cards. Each card SHALL show the exercise name, one line per set with the recorded reps and weight (a weight that was never recorded SHALL show as "—"), and the recorded feedback when there is any. The view SHALL work for completed and in-progress sessions and for sessions of archived plan versions.

#### Scenario: Recorded values shown
- **WHEN** a session whose exercise has two sets recorded as 8 reps at 60 and 6 reps at 62.5 is opened
- **THEN** the exercise card lists "Set 1" with 8 reps and 60, and "Set 2" with 6 reps and 62.5

#### Scenario: Unrecorded weight
- **WHEN** a set of the session has no recorded weight
- **THEN** its weight is shown as "—"

#### Scenario: Feedback shown
- **WHEN** an exercise of the session has feedback
- **THEN** the feedback text is shown on its card, and no feedback line is shown when it has none

### Requirement: Editing a session in Replay
The Replay view SHALL offer an Edit action that makes each set's reps, each set's weight, and each exercise's feedback editable. Saving SHALL write the changed values to the session and return the view to read-only showing them; cancelling SHALL discard all changes. Reps SHALL be whole numbers of at least 0 and weights numbers of at least 0; an invalid entry SHALL block saving with a message. Clearing the feedback SHALL record no feedback. The session's completion state and end time SHALL NOT change.

#### Scenario: Edit and save
- **WHEN** the user taps Edit, changes the reps of one set and the feedback of one exercise, and taps Save
- **THEN** the view is read-only again showing the new values, and reopening the session shows them too

#### Scenario: Cancel discards
- **WHEN** the user taps Edit, changes a weight, and taps Cancel
- **THEN** the view is read-only again showing the original values

#### Scenario: Invalid weight blocks saving
- **WHEN** the user enters a weight that is not a number of at least 0 and taps Save
- **THEN** nothing is written, a message explains the problem, and the view stays in edit mode

#### Scenario: Clearing feedback
- **WHEN** the user empties an exercise's feedback and saves
- **THEN** that exercise shows no feedback afterwards

### Requirement: Graphs view
The Graphs view SHALL show, in plan order inside a vertically scrollable list, one line graph per exercise of the session. Each graph SHALL plot the exercise's recorded weights over time across every version of the plan chain, oldest first, with labelled axes. Parts of the line between points of the session's own plan version SHALL be solid and all other parts dotted. An exercise with no recorded weights SHALL show "No recorded weights yet" instead of a graph. Scrolling over a graph SHALL scroll the list.

#### Scenario: One graph per exercise
- **WHEN** the Graphs tab of a session with three exercises is shown
- **THEN** three graphs are listed in plan order, each titled with its exercise name

#### Scenario: Solid and dotted lines
- **WHEN** an exercise was also tracked on earlier versions of the plan
- **THEN** the points from earlier versions are joined by a dotted line, and the points from the session's own version are joined by a solid line

#### Scenario: No history
- **WHEN** none of an exercise's sets have a recorded weight
- **THEN** its entry shows "No recorded weights yet" and no graph

#### Scenario: Scrolling over a graph
- **WHEN** the user drags vertically on a graph
- **THEN** the list of graphs scrolls
