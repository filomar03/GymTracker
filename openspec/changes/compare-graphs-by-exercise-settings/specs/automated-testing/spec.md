# Spec Delta

## MODIFIED Requirements

### Requirement: Progress-graph time layout and cuts are tested
The chronological placement of sessions on the progress graphs and the cutting of long pauses (R-CMP-GRAPH-10, R-CMP-GRAPH-11) SHALL be tested both as pure units and as rendered graphs. The unit tests SHALL cover the cut rule at its boundaries (the strict limit, the minimum cut, the typical-gap factor, the smallest graph that can cut, first and last gaps, several cuts, cutting turned off). The rendered tests SHALL cover the cut marker, the minimum-cut and period controls of the graphs view, cuts being computed on the plotted sessions only, the selected-date label and dense graphs (R-CMP-GRAPH-12, R-CMP-GRAPH-13).

#### Scenario: The cut rule is exact at its limit
- **WHEN** `layoutTimeline` lays out weekly sessions with a gap of exactly the limit and then one day more
- **THEN** the first gap is not cut and the second is, and a larger minimum cut un-cuts the second

#### Scenario: A cut is drawn under the data
- **WHEN** a graph has a pause that is cut
- **THEN** one dotted gray line is rendered midway between the two sessions around it, before the series, and both series still cross the pause

#### Scenario: The minimum cut changes the graph
- **WHEN** the minimum cut chip is changed in the graphs view
- **THEN** the cut lines of every graph follow the new limit, the plotted sessions and windows are unchanged, and open tooltips close

#### Scenario: Cuts follow the plotted sessions
- **WHEN** strict exercise match hides a session that bridged a long pause
- **THEN** the pause is cut, and it is not cut again once flexible match is selected

#### Scenario: Dense graphs have no cuts
- **WHEN** a graph plots 41 sessions with a long pause
- **THEN** no cut line, tooltip or touch target is rendered, and with exactly 40 sessions they are
