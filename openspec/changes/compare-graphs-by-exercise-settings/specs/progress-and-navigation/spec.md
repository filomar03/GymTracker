# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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

#### Scenario: Switch is on when the screen opens
- **WHEN** the user opens a session's Graphs tab, even after selecting Flexible on an earlier visit
- **THEN** Strict is selected and every graph plots only sessions with the opened session's settings

#### Scenario: Only this version
- **WHEN** an exercise was tracked with other settings at up to 100 kg and with the opened session's settings at 60 to 70 kg, and Strict is selected
- **THEN** its graph plots only the sessions with the opened session's settings, whatever their plan version, and its axis, date labels and cuts come from those sessions only
- **WHEN** the user selects Flexible
- **THEN** every session of the chain in the window is plotted

#### Scenario: Switch applies to every graph
- **WHEN** the session has three exercises and the user selects Flexible
- **THEN** all three graphs plot every session of the chain

#### Scenario: No sets on this version
- **WHEN** Strict is selected and an exercise has recorded sets in the chain but none with the opened session's settings
- **THEN** its entry shows a message instead of a graph
- **WHEN** an exercise has no recorded sets anywhere in the chain
- **THEN** its entry shows "No recorded weights yet" in either mode

#### Scenario: Switching closes tooltips
- **WHEN** tooltips are open on one or more graphs and the user changes the exercise match
- **THEN** every graph's tooltips close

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
- **THEN** both lines still join the sessions on either side of it, solid or dotted by the plan-version rule, and the gray line does not replace them

#### Scenario: Cuts follow the filters
- **WHEN** the user changes the exercise match, or changes the budget or the minimum cut, so that a long gap is no longer between two plotted sessions or a cut, or becomes one
- **THEN** the cuts of every graph are recomputed from the sessions now plotted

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

#### Scenario: The switch does not move the window
- **WHEN** the user selects Flexible and then Strict again
- **THEN** every graph's window does not change


### Requirement: Graphs need two sessions
When exactly one session of an exercise is plotted, after the graph's window and the exercise match, the exercise's entry SHALL show "Not enough data" and no graph. An exercise with two or more plotted sessions SHALL show its graph, and an exercise with none SHALL show the message that its own scenario describes.

#### Scenario: One session in the window
- **WHEN** an exercise has recorded sets in a single session inside its window
- **THEN** its entry shows "Not enough data" and no graph

#### Scenario: One session on this version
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

### Requirement: Graphs wait for the session in progress
For the session in progress, the Graphs tab SHALL stay in the tab bar and remain reachable by tap and swipe. Instead of the match control, period controls and graphs, it SHALL show only the message "Graphs are available once the session is complete". Once the session is completed and opened from Progress, its Graphs tab SHALL behave as for any completed session.

#### Scenario: Graphs placeholder
- **WHEN** the user opens the session in progress from the Resume card and selects the Graphs tab
- **THEN** only "Graphs are available once the session is complete" is shown, with no graph, match control or period control

#### Scenario: Replay draft survives the Graphs tab
- **WHEN** the user edits a set of the session in progress in Replay, switches to Graphs and back without saving
- **THEN** the unsaved edit is still in the Replay draft
