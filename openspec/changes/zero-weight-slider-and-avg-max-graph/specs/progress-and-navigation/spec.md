# Spec Delta

## MODIFIED Requirements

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
The Graphs view SHALL show, in plan order inside a vertically scrollable list, one graph per exercise of the session. Each graph SHALL plot, per session of the exercise across every version of the plan chain, oldest first, two lines: a blue line for the average weight of the session's sets and a red line for the heaviest, with a legend and a weight axis labelled in kg. Parts of either line between points of the session's own plan version SHALL be solid and all other parts dotted. An exercise with no recorded sets SHALL show "No recorded weights yet" instead of a graph. Scrolling over a graph SHALL scroll the list.

#### Scenario: One graph per exercise
- **WHEN** the Graphs tab of a session with three exercises is shown
- **THEN** three graphs are listed in plan order, each titled with its exercise name

#### Scenario: Average and heaviest lines
- **WHEN** a session of the exercise recorded sets at 60, 62.5 and 65
- **THEN** that session's point is at 62.5 on the blue line and at 65 on the red line, and the legend names blue as the average and red as the heaviest

#### Scenario: Zero weights count
- **WHEN** a session of the exercise recorded sets at 0 and 20
- **THEN** that session's point is at 10 on the blue line and at 20 on the red line

#### Scenario: Solid and dotted lines
- **WHEN** an exercise was also tracked on earlier versions of the plan
- **THEN** on both lines the points from earlier versions are joined by a dotted line, and the points from the session's own version are joined by a solid line

#### Scenario: No history
- **WHEN** an exercise has no recorded sets in the chain
- **THEN** its entry shows "No recorded weights yet" and no graph

#### Scenario: Scrolling over a graph
- **WHEN** the user drags vertically on a graph
- **THEN** the list of graphs scrolls
