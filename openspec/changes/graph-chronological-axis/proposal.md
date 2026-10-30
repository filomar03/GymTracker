# Proposal

## Why

The progress graphs lay sessions out evenly spaced (`x = i / (n - 1)`), so a three-month layoff looks the same as a three-day rest and the horizontal axis says nothing about *when* a session happened. Putting sessions at their chronological position fixes that, but pure linear time makes a long pause squeeze every session around it into an unreadable cluster, and a graph with years of history becomes too dense for tapping tooltips. This change makes the axis chronological while keeping the graph legible: long pauses are compressed and marked, the plotted history is bounded by a date range the user can change, and very busy graphs fall back to a plain line.

## What Changes

- The x axis of every progress graph becomes **linear in the session start time**, not evenly spaced.
- **Cuts**: a gap between two consecutive visible sessions larger than `max(14 days, 4 × typical)` (where `typical = max(median gap, 1 day)`) is drawn as one `typical` gap, with a vertical gray dotted line across the plot at the cut. Cuts are computed on the sessions actually visible (after the range and version filters).
- **Date tooltip**: the selected session also shows its date as `dd/mm/yy` on the x axis, between the first and last date labels, joined to the session's points by a vertical line; the edge date label it would overlap is hidden meanwhile.
- **Date-range picker**: a From / To date control above the graph list, next to the "Include other versions" switch, applies to every graph. Its default is a 6-month window ending at the latest chain session within 3 months after the opened session (or at the opened session itself). The range is pushed into the history query's `WHERE`. A graph with nothing in the range says so.
- **Dense mode**: a graph with more than `DENSE_SESSIONS` (40) visible sessions draws only the axes, legend, first/last date labels, the (solid/dotted) line and the opened session's dots, with a caption asking to narrow the range. It has no cuts, tooltips, selection or touch handling, so a horizontal swipe on it switches the session tabs again.
- `yMax` is computed with `reduce` instead of spreading the points into `Math.max`.
- The normative spec `guidelines/SPEC-LLM-v2.md` (R-CMP-GRAPH, R-SESS-1, R-SESS-3, R-SES-HISTORY) is updated in the same change.

Out of scope: asynchronous or chunked history loading and per-session SQL aggregation (a later async-DB change), tuning `DENSE_SESSIONS` on real data, and any change to how a session's average and heaviest weights are computed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `progress-and-navigation`: the "Graphs view" requirement changes: chronological x axis with cuts, date tooltip, date-range picker with its default and empty state, dense mode, and the swipe exception for dense graphs.
- `service-layer`: the "Exercise history is resolved across the chain" requirement gains an optional date range, and the service exposes the two small reads the Graphs view needs for the picker default and the "no history at all" state.

## Impact

- Code: `src/components/progress-graph.tsx` (time scale, cuts, date tooltip, dense rendering, nearest-in-x), `src/components/graphs-view.tsx` (range state and picker, default range, empty states, dense wiring), `src/services/tracking.ts` and `src/services/types.ts` (range parameter on `getExerciseHistory`; chain-session-date and has-history reads).
- Dependency: `@react-native-community/datetimepicker`, added with `npx expo install` (SDK 58, included in Expo Go, so no new development build is needed).
- Docs: `guidelines/SPEC-LLM-v2.md`. No database schema change (`guidelines/db_schema` untouched).
- Related in-flight change `add-test-suite` lists graph tests; its catalog may need new cases for the time scale and cut computation after this lands.
