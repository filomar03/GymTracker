# Proposal

## Why

The progress graphs lay sessions out evenly spaced (`x = i / (n - 1)`), so a three-month layoff looks the same as a three-day rest and the horizontal axis says nothing about *when* a session happened. Putting sessions at their chronological position fixes that, but pure linear time makes a long pause squeeze every session around it into an unreadable cluster, and a graph with years of history becomes too dense for tapping tooltips. This change makes the axis chronological while keeping the graph legible: long pauses are compressed and marked, each graph plots a sliding window of history whose size (the budget) and whose shortest cuttable pause the user can change, and very busy or very thin graphs fall back to a plain line or a "Not enough data" message.

## What Changes

- The x axis of every progress graph becomes **linear in the session start time**, not evenly spaced.
- **Cuts**: a gap between two consecutive visible sessions larger than `max(minCut, 4 × typical)` (where `typical` is the median gap and `minCut` is the user's minimum-cut choice, 14 days by default) is drawn as one `typical` gap, with a vertical gray dotted line across the plot at the cut. Cuts are computed on the sessions actually visible (after the window and version filters).
- **Date tooltip**: the selected session also shows its date, in the same format as the first and last date labels, on the x axis, between the first and last date labels, joined to the session's points by a vertical line; the edge date label it would overlap is hidden meanwhile.
- **Period controls**: above the graph list, next to the "Include other versions" switch, a **budget** control (1, 2, 3, 6 or 12 months, default 6) and a **minimum-cut** control (7, 14, 30 or 60 days, default 14). Both apply to every graph, reset to their defaults whenever the view is opened, and close all open tooltips when changed. There are no date pickers.
- **Sliding window per graph**: each exercise's graph has its own window exactly *budget* months wide, which always contains the opened session. It starts centred on the opened session (half the budget before, half after) and slides back as a whole until its last day is the day of a session of that exercise (after the opened session); if there is none, it ends at the opened session. The window is pushed into the history query's `WHERE`.
- **Not enough data**: an exercise with exactly one plotted session shows "Not enough data" instead of a graph. Single-session graphs are no longer drawn.
- **Dense mode**: a graph with more than `DENSE_SESSIONS` (40) visible sessions draws only the axes, legend, first/last date labels, the (solid/dotted) line and the opened session's dots, with a caption asking to choose a shorter period. It has no cuts, tooltips, selection or touch handling, so a horizontal swipe on it switches the session tabs again.
- `yMax` is computed with `reduce` instead of spreading the points into `Math.max`.
- The normative spec `guidelines/SPEC-LLM-v2.md` (R-CMP-GRAPH, R-SESS-1, R-SESS-3, R-SES-HISTORY) is updated in the same change.

Out of scope: asynchronous or chunked history loading and per-session SQL aggregation (a later async-DB change), tuning `DENSE_SESSIONS` on real data, free-form date ranges, and any change to how a session's average and heaviest weights are computed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `progress-and-navigation`: the "Graphs view" requirement changes: chronological x axis with cuts, date tooltip, period controls (budget and minimum cut) with a per-graph sliding window and its empty states, "Not enough data" for single-session graphs, dense mode, and the swipe exception for dense graphs.
- `service-layer`: the "Exercise history is resolved across the chain" requirement gains an optional date range, and the service exposes the two small reads the Graphs view needs for the window's end and the "no history at all" state.

## Impact

- Code: `src/components/progress-graph.tsx` (time scale, configurable minimum cut, date tooltip, dense rendering, nearest-in-x), `src/components/graphs-view.tsx` (budget and minimum-cut state, per-exercise windows, empty and "Not enough data" states, dense wiring), `src/components/choice-chips.tsx` (new, the two controls), `src/services/tracking.ts` and `src/services/types.ts` (range parameter on `getExerciseHistory`; exercise-scoped latest-session and has-history reads).
- No native dependency: the date pickers (`@react-native-community/datetimepicker`, `src/components/date-field.tsx`) added earlier in this change are removed again.
- Docs: `guidelines/SPEC-LLM-v2.md`. No database schema change (`guidelines/db_schema` untouched).
- Related in-flight change `add-test-suite` lists graph tests; its catalog needs cases for the time scale, cut computation and window helpers after this lands.
