## MODIFIED Requirements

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
