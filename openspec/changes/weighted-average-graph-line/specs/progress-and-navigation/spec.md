## MODIFIED Requirements

### Requirement: Graphs view
The Graphs view SHALL show, in plan order inside a vertically scrollable list, one graph per exercise of the session, each in its own card. Each graph SHALL plot, per session of the exercise across every version of the plan chain (including sessions newer than the opened one) that started inside the graph's own window (see "Graph sliding window"), each at its chronological position on the x axis, two lines: a blue line for the average weight of the session's sets, weighted by their reps (the sum of weight × reps over the sum of reps) and a red line for the heaviest, with a legend and a weight axis labelled in kg. The weight axis SHALL start at the largest multiple of 5 kg strictly smaller than the lowest average weight plotted, or at 0 kg when that is less than 5 kg, which is the graph's baseline, and nothing SHALL be drawn below it; it SHALL top out at the smallest multiple of 5 kg strictly greater than the heaviest weight plotted, and SHALL be labelled only at its start, at that top value and halfway between them. No horizontal guide line SHALL be drawn besides the baseline. A graph's plot area is the rectangle in which points can be plotted: from the weight labels to the right end of the baseline, and from the top of the weight axis down to the baseline. Sessions SHALL NOT be drawn as dots, except: the opened session's points SHALL always be drawn as dots, bigger than other dots, in the same colour as their line, and are its only marking (no vertical line SHALL be drawn for it); and the selected session's points SHALL be drawn as dots while its tooltips are open. A session's red point SHALL be drawn 3 px above its true position only when the session's red and blue points are less than 3 px apart, so both stay visible where they coincide; when they are 3 px or more apart, the red point SHALL be drawn at its true position. The legend SHALL name only the two lines and SHALL NOT have a current-session entry. Parts of either line between points of the session's own plan version SHALL be solid and all other parts dotted. An exercise with no recorded sets in the chain SHALL show "No recorded weights yet" instead of a graph, and an exercise with a single plotted session SHALL show "Not enough data" instead (see "Graphs need two sessions"). In a graph that is not dense, tapping anywhere in its plot area SHALL select the session whose point is horizontally nearest to the tap, whatever its height and whatever line, if any, was tapped, and SHALL open both of its tooltips, each with its series and exact weight: the heaviest one right above the session's red point and the average one right below its blue point, placed as if that point itself had been tapped. When the session's two points are less than 24 px apart, or when the two tooltips placed that way would overlap each other or one of them would cover the session's other dot, they SHALL instead be stacked together, the heaviest one above the average one, right above the red point or right below the blue one. Tooltips SHALL be drawn entirely inside the plot area. Each graph SHALL have at most one session's tooltips open, and several graphs MAY have theirs open at the same time. A graph's tooltips SHALL close when its plot area is tapped again nearest to the selected session, or when its card is tapped outside the plot area (its title, legend or axis labels); tapping its plot area nearest to another session SHALL move them to that session. Tapping the list outside every card SHALL close the tooltips of every graph. A horizontal drag that starts anywhere in the plot area of a graph that is not dense SHALL select the session horizontally nearest to the finger and open its tooltips, whether or not the graph had tooltips open and wherever the drag started, then move the selection, with its dots and tooltips, to the session nearest to the finger as it moves; the selection SHALL stay where the drag ends. Vertical drags over a graph SHALL scroll the list. A horizontal swipe that starts in the plot area of a graph that is not dense SHALL NOT switch the session's tabs; one that starts anywhere else on the Graphs tab, including a graph's axis labels or the plot area of a dense graph, SHALL. Above the list, a single switch labelled "Include other versions" SHALL apply to every graph; it SHALL be on whenever the screen is opened. While it is off, each graph SHALL plot only the sessions of the opened session's own plan version, with the axis, the date labels and the cuts computed from those sessions only, and an exercise with recorded sets in the chain but none plotted SHALL show a message instead of a graph, as the graph period requirements describe. Changing the switch SHALL close the tooltips of every graph.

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
- **WHEN** an exercise was also tracked on earlier versions of the plan
- **THEN** on both lines the points from earlier versions are joined by a dotted line, and the points from the session's own version are joined by a solid line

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
- **WHEN** the user drags horizontally starting elsewhere on the Graphs tab, such as the switch row, the period controls, a card's title, a graph's axis labels, the plot area of a dense graph or the space between cards
- **THEN** the pages slide to Replay as before

#### Scenario: Switch is on when the screen opens
- **WHEN** the user opens a session's Graphs tab, even after turning the switch off on an earlier visit
- **THEN** the "Include other versions" switch is on and every graph plots every session of the chain

#### Scenario: Only this version
- **WHEN** an exercise was tracked on an earlier version of the plan at up to 100 kg and on the opened session's version at 60 to 70 kg, and the user turns the switch off
- **THEN** its graph plots only the sessions of the opened session's version, all segments are solid, the axis tops out at 75 kg, the date labels are the first and last of those sessions, and the opened session's points are still bigger dots
- **WHEN** the user turns the switch back on
- **THEN** the earlier version's sessions are plotted again on dotted segments and the axis tops out at 105 kg

#### Scenario: Switch applies to every graph
- **WHEN** the session has three exercises and the user turns the switch off
- **THEN** all three graphs plot only the sessions of the opened session's version

#### Scenario: No sets on this version
- **WHEN** the switch is off and an exercise has recorded sets only on other versions of the chain
- **THEN** its entry shows "No recorded weights on this version in this period" and no graph
- **WHEN** an exercise has no recorded sets anywhere in the chain
- **THEN** its entry shows "No recorded weights yet" whatever the switch's state

#### Scenario: Switching closes tooltips
- **WHEN** tooltips are open on one or more graphs and the user changes the switch
- **THEN** the tooltips of every graph close
