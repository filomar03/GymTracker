# Spec Delta

## MODIFIED Requirements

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
