# Spec Delta

## MODIFIED Requirements

### Requirement: Graphs view
The Graphs view SHALL show, in plan order inside a vertically scrollable list, one graph per exercise of the session, each in its own card. Each graph SHALL plot, per session of the exercise across every version of the plan chain (including sessions newer than the opened one) that started inside the graph's own window (see "Graph sliding window"), each at its chronological position on the x axis, two lines: a blue line for the average weight of the session's sets and a red line for the heaviest, with a legend and a weight axis labelled in kg. The weight axis SHALL start at 0 kg, which is the graph's baseline, and nothing SHALL be drawn below it; it SHALL top out at the smallest multiple of 5 kg strictly greater than the heaviest weight plotted, and SHALL be labelled only at 0 kg, at that top value and halfway between them. No horizontal guide line SHALL be drawn besides the baseline. A graph's plot area is the rectangle in which points can be plotted: from the weight labels to the right end of the baseline, and from the top of the weight axis down to the baseline. Sessions SHALL NOT be drawn as dots, except: the opened session's points SHALL always be drawn as dots, bigger than other dots, in the same colour as their line, and are its only marking (no vertical line SHALL be drawn for it); and the selected session's points SHALL be drawn as dots while its tooltips are open. A session's red point SHALL be drawn 3 px above its true position only when the session's red and blue points are less than 3 px apart, so both stay visible where they coincide; when they are 3 px or more apart, the red point SHALL be drawn at its true position. The legend SHALL name only the two lines and SHALL NOT have a current-session entry. Parts of either line between points of the session's own plan version SHALL be solid and all other parts dotted. An exercise with no recorded sets in the chain SHALL show "No recorded weights yet" instead of a graph, and an exercise with a single plotted session SHALL show "Not enough data" instead (see "Graphs need two sessions"). In a graph that is not dense, tapping anywhere in its plot area SHALL select the session whose point is horizontally nearest to the tap, whatever its height and whatever line, if any, was tapped, and SHALL open both of its tooltips, each with its series and exact weight: the heaviest one right above the session's red point and the average one right below its blue point, placed as if that point itself had been tapped. When the session's two points are less than 24 px apart, or when the two tooltips placed that way would overlap each other or one of them would cover the session's other dot, they SHALL instead be stacked together, the heaviest one above the average one, right above the red point or right below the blue one. Tooltips SHALL be drawn entirely inside the plot area. Each graph SHALL have at most one session's tooltips open, and several graphs MAY have theirs open at the same time. A graph's tooltips SHALL close when its plot area is tapped again nearest to the selected session, or when its card is tapped outside the plot area (its title, legend or axis labels); tapping its plot area nearest to another session SHALL move them to that session. Tapping the list outside every card SHALL close the tooltips of every graph. While a graph has tooltips open, a horizontal drag that starts in its plot area nearest to the selected session SHALL move the selection, with its dots and tooltips, to the session horizontally nearest to the finger as it moves, and the selection SHALL stay where the drag ends; any other horizontal drag in a plot area SHALL change nothing. Vertical drags over a graph SHALL scroll the list. A horizontal swipe that starts in the plot area of a graph that is not dense SHALL NOT switch the session's tabs; one that starts anywhere else on the Graphs tab, including a graph's axis labels or the plot area of a dense graph, SHALL. Above the list, a single switch labelled "Include other versions" SHALL apply to every graph; it SHALL be on whenever the screen is opened. While it is off, each graph SHALL plot only the sessions of the opened session's own plan version, with the axis, the date labels and the cuts computed from those sessions only, and an exercise with recorded sets in the chain but none plotted SHALL show a message instead of a graph, as the graph period requirements describe. Changing the switch SHALL close the tooltips of every graph.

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

#### Scenario: Axis starts at zero
- **WHEN** every recorded weight of an exercise is between 60 and 80 kg
- **THEN** the weight axis runs from 0 kg at the bottom of the plot to 85 kg at the top, it is labelled only "0 kg", "42.5 kg" and "85 kg", and no guide line is drawn besides the baseline

#### Scenario: Axis top is the next multiple of 5
- **WHEN** the heaviest recorded weight of an exercise is 53.75 kg
- **THEN** the weight axis tops out at 55 kg and is labelled "0 kg", "27.5 kg" and "55 kg"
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
- **WHEN** a graph's tooltips are open and the user drags horizontally, starting in its plot area nearest to the selected session
- **THEN** as the finger moves, the selection moves to the session horizontally nearest to it, with its dots and tooltips, the tabs do not switch, and the session selected when the finger lifts stays selected
- **WHEN** the horizontal drag starts in the plot area nearest to another session, or the graph has no tooltips open
- **THEN** the selection does not change and the tabs do not switch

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

## ADDED Requirements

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
Gaps between consecutive plotted sessions SHALL be measured in days; the typical gap is their median. A gap longer than the larger of the chosen minimum cut (14 days by default, see "Graphs period controls") and four typical gaps SHALL be a cut: it SHALL be drawn as wide as one typical gap, with a vertical dotted gray line across the full height of the plot area in the middle of it. Cuts SHALL be computed on the sessions actually plotted, after the graph's window and the "Include other versions" switch, and a dense graph SHALL have none.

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
- **THEN** both lines still join the sessions on either side of it, solid or dotted by the plan-version rule, and the gray line does not replace them

#### Scenario: Cuts follow the filters
- **WHEN** the user turns the "Include other versions" switch off, or changes the budget or the minimum cut, so that a long gap is no longer between two plotted sessions or a cut, or becomes one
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
Above the graph list, below the "Include other versions" switch, the Graphs view SHALL show two controls: a budget control with the options 1, 2, 3, 6 and 12 months, and a minimum-cut control with the options 7, 14, 30 and 60 days. Whenever the Graphs view is opened the budget SHALL be 6 months and the minimum cut 14 days, whatever was chosen on an earlier visit. The budget SHALL set the width of every graph's window (see "Graph sliding window"), in addition to the switch, and the minimum cut SHALL set the shortest pause that can be cut (see "Long pauses are cut"). Changing either control SHALL close the tooltips of every graph. The controls and the switch SHALL NOT change one another's value.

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
- **WHEN** an exercise has recorded sets in the chain but none inside its window and the switch is on
- **THEN** its entry shows "No recorded weights in this period" and no graph
- **WHEN** the switch is off and the opened session's version has no recorded sets inside the window
- **THEN** its entry shows "No recorded weights on this version in this period" and no graph

#### Scenario: Controls close tooltips
- **WHEN** tooltips are open on one or more graphs and the user changes the budget or the minimum cut
- **THEN** the tooltips of every graph close

#### Scenario: Controls are independent
- **WHEN** the user changes the budget, then turns the "Include other versions" switch off and on again
- **THEN** the minimum cut and the switch's value are as before the budget change, and the budget is as the user left it

### Requirement: Graph sliding window
Each graph SHALL have its own window, exactly as many calendar months wide as the budget, that always contains the opened session's day. The window SHALL start centred on the opened session, from half the budget before it to half the budget after it, and then slide back in time as a whole, keeping its width, until its last day is the local day of a session of the graph's exercise; it SHALL stop at the opened session's day when none is found before then. That is, its last day SHALL be the local day of the latest completed session of the plan's chain, in which the exercise has a recorded set, that started after the opened session and no later than half the budget after it, or the opened session's day when there is no such session, and its first day SHALL be the budget earlier than its last day. The window of a graph SHALL NOT depend on the "Include other versions" switch, on the minimum cut, on any other graph or on any earlier visit; windows of different graphs MAY differ.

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

#### Scenario: The switch does not move the window
- **WHEN** the user turns the "Include other versions" switch off and on again
- **THEN** every graph's window does not change

### Requirement: Graphs need two sessions
When exactly one session of an exercise is plotted, after the graph's window and the "Include other versions" switch, the exercise's entry SHALL show "Not enough data" and no graph. An exercise with two or more plotted sessions SHALL show its graph, and an exercise with none SHALL show the message that its own scenario describes.

#### Scenario: One session in the window
- **WHEN** an exercise has recorded sets in a single session inside its window
- **THEN** its entry shows "Not enough data" and no graph

#### Scenario: One session on this version
- **WHEN** an exercise has several sessions in its window but only one on the opened session's version, and the switch is off
- **THEN** its entry shows "Not enough data" and no graph
- **WHEN** the switch is turned on
- **THEN** its graph is shown

#### Scenario: Two sessions make a graph
- **WHEN** an exercise has two sessions in its window
- **THEN** its graph is shown with both sessions

#### Scenario: A larger budget brings a graph
- **WHEN** an exercise has one session inside its 1-month window and another one 3 months earlier, and the user chooses 6 months
- **THEN** the entry that showed "Not enough data" now shows a graph with both sessions


### Requirement: Dense graphs
A graph that plots more than 40 sessions SHALL be dense. A dense graph SHALL draw only the weight axis, the legend, the first and last date labels, both lines (solid and dotted by plan version as in any graph) at their chronological positions with no cuts, the opened session's dots, and a caption reading "More than 40 sessions: choose a shorter period for details". It SHALL have no tooltips, no selection and no touch handling. Whether a graph is dense SHALL be decided for each graph from the sessions actually plotted, after the graph's window and the switch.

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
