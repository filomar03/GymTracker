# Design

## Context

`ProgressGraph` (`src/components/progress-graph.tsx`) maps session `i` of `n` to `x = i / (n - 1)`, draws two `<Line>` elements per segment per series, and finds the tapped/dragged session with index arithmetic (`round(px / plotW * (n - 1))`). `GraphsView` (`src/components/graphs-view.tsx`) loads every set of each exercise across the chain once per `replay` (`getExerciseHistory`, synchronous `expo-sqlite`), aggregates sets into one point per session, and filters by the "Include other versions" switch. `started_at` is stored as a UTC ISO text written by `toISOString()` (fixed width), and `src/utils/date.ts` already converts local days to UTC `[start, end)` bounds (`localDayRange`, `UtcRange`) for the day and month reads. See proposal.md for motivation and the specs for behaviour.

Constraints: horizontal drags in a normal plot area must keep beating the tab pager (the plot area's pan gesture activates at 10 px, the pager at 15 px); a dense graph must not mount that gesture at all; Expo SDK 58 (`package.json`), so any new native module must be Expo-compatible (`npx expo install`). The period controls need none.

## Goals / Non-Goals

**Goals:**
- Keep the time-scale, cut, window and nearest-session logic in pure functions, apart from the SVG component, so they can be tested without rendering.
- One drawing path for lines in normal and dense graphs.
- Window logic and range filtering behind the service layer, as the specs require (R-LAYER-2: screens never query directly).

**Non-Goals:**
- Async or chunked loading, per-session SQL aggregation, list virtualisation: a later async-DB change.
- Remembering the budget or the minimum cut between visits, free-form date ranges, a "today" end for the axis.
- Tuning `DENSE_SESSIONS`, `CUT_FACTOR`, the default minimum cut and the control options on real data.

## Decisions

### 1. Time scale as a pure helper: `src/utils/graph-time.ts`

`layoutTimeline(times: number[], opts: { cut: boolean; cutMinDays?: number }): { x: number[]; cuts: number[] }` takes the sessions' start times (ms, oldest first) and returns each session's position as a fraction `0..1` of the plot width plus the indices `i` whose gap `i → i+1` is cut. `cutMinDays` defaults to `CUT_MIN_DAYS = 14`.

```
gapDays[i]   = (t[i+1] - t[i]) / 86_400_000
typical      = median(gapDays)
cut[i]       = gapDays[i] > max(cutMinDays, CUT_FACTOR = 4 * typical)
width[i]     = cut[i] ? typical : gapDays[i]
x[0] = 0;  x[i+1] = x[i] + width[i] / sum(width)
```

- The median of an even number of gaps is the mean of the two middle ones. With two gaps or fewer the formula can never cut (shown in the spec as "three sessions or fewer"), so no special case is coded, and that holds for any `cutMinDays`.
- `typical` has no lower bound. A 1-day floor was built first and removed after use on a phone: the minimum cut is never below 7 days, so a floor of 1 (4 × 1 = 4 days) could never decide what is cut, and its only effect was to draw each cut wider than an ordinary gap when sessions sit hours apart, up to 90% of the plot with sessions minutes apart.
- `sum(width) = 0` (every session at the same instant; a single session never reaches the graph, see decision 9) → all `x = 0.5`.
- The component maps the fraction to pixels: `PAD.left + x * plotW`.
- Alternative considered, a fixed-pixel cut and a 30-day threshold: rejected during exploration, because an infrequent trainer gets a cut at every gap and cuts have no upper bound on the width they take. The median keeps the rule relative to the user's own cadence; the minimum cut (default 14 days, user-selectable) stops a frequent trainer's short break from being marked.
- `CUT_MIN_DAYS`, `CUT_FACTOR` and `DENSE_SESSIONS` are named constants next to the code that uses them. The minimum-cut options `[7, 14, 30, 60]` are exported from the same file.

### 2. Nearest session by x

`nearestIndex(x: number[], fraction: number): number` scans the fractions (at most `DENSE_SESSIONS` of them in a normal graph) and returns the nearest, preferring the later one on a tie. The tap handler and the drag callbacks keep calling `latest.current.nearest(px)`, so the gesture setup stays built once, reading through `latest`. The only addition is where a drag's start comes from: `onBegin` records the touch-down `x`, because by `onActivate` the finger has moved past the 10 px activation offset and on Android the translation restarts there, which picked a neighbouring session whenever sessions sit closer than about 20 px.

### 3. Cuts are drawn, never hidden by the lines

A cut is a vertical `Line` at the midpoint of the gap, from the top of the plot to the baseline, in `theme.textSecondary` at reduced opacity, `strokeDasharray="2,4"`. It is drawn before the series so the data stays on top. Both series continue across the cut unchanged. Cuts do not affect `yMax`, the y scale or tooltip placement; `placeTooltips` already clamps horizontally.

### 4. Date tooltip on the axis

Drawn in the bottom padding on the same baseline as the edge date labels (`y = HEIGHT - 8`):

- Text in the same format as the edge labels (`shortDate`, local day, locale short month). A fixed `dd/mm/yy` was built first and replaced after use on a phone, so the axis shows one date format.
- Centre `x(selected)` clamped so the text stays within `[PAD.left, width - PAD.right]` (width constant, `DATE_LABEL_WIDTH`).
- A vertical connector from just above the label to `min(redY, blueY)`, drawn before the tooltips so their boxes cover it.
- The first / last edge label is not rendered when its estimated horizontal span (`DATE_LABEL_WIDTH`, anchored as today) intersects the date's. The width is a constant: `react-native-svg` has no text measurement.

### 5. Lines as paths, one drawing code path

For each series build two `d` strings: segments whose two ends are `own` (solid) and all others (dotted, `strokeDasharray="2,5"`, round caps). Consecutive segments of the same class share one subpath (`M … L … L …`). A graph therefore has at most four path elements regardless of session count, replacing `2 × (n - 1)` `<Line>` elements. Dense and normal graphs use the same builder. A side effect worth knowing: dotted runs now keep one dash rhythm along the run instead of restarting at every segment.

### 6. Dense mode inside `ProgressGraph`

`const dense = points.length > DENSE_SESSIONS` (40). `ProgressGraph` receives the already filtered points, so "dense" automatically follows the window and switch. When dense:

- cuts are not computed (`x` comes from the same helper with `cuts` ignored, and widths uncapped: the helper takes a `{ cut: boolean }` option);
- the `GestureDetector` / `Pressable` overlay is not mounted, which is also what lets the tab pager take horizontal swipes (the spec exception) and lets the list scroll;
- tooltips, selected dots, the date tooltip and cut lines are skipped, and `selected` is ignored;
- dots: only `currentIndex`, through the existing `hasDots`;
- a caption `ThemedText` under the SVG: "More than 40 sessions: choose a shorter period for details". Unlike a fixed range, the budget control gives the user a way to act on it.

`GraphsView` needs no dense logic. A stale `selected` value is harmless because every budget, minimum-cut or switch change already clears it.

### 7. Budget, minimum cut and the per-graph sliding window in `GraphsView`

State is `budget` (months, one of `BUDGET_OPTIONS = [1, 2, 3, 6, 12]`, default 6) and `cutMinDays` (one of `CUT_MIN_OPTIONS`, default 14), initialised once per mounted view (so they reset whenever the screen is opened, like the switch; both tabs stay mounted, so tab switches keep them). Changing either clears every selection.

Window per exercise, from `S` = the opened session's start (`startedAt`; today when absent) and `B` = the budget:

```
until = lookaheadEnd(S, B)                    (half the budget after S: the midpoint of S and addMonths(S, B))
last  = getLatestExerciseSessionStart(planId, exerciseId, S, until)   (null when none)
end   = last ?? S
to    = local day of end
from  = addMonths(to, -B)                     (day of month clamped, e.g. 31 Aug → 28/29 Feb)
```

This is the closed form of "start centred on S, from S − B/2 to S + B/2, then slide the whole window back, keeping its width B, until its right edge sits on a session of the exercise": the window cannot slide past S (it must keep containing the opened session), so S is where it stops when no session is found. Because `until ≤ S + B/2`, `from ≤ S − B/2`: the window always contains S, so no extra check is needed for that. Each exercise computes its own window, so the graphs of one session can cover different periods.

`addMonths(date, n)` and `lookaheadEnd(date, months)` live in `src/utils/date.ts` next to `localMidnight`; calendar-month arithmetic uses local time, so the result matches what the user sees. For odd budgets (1, 3) the lookahead is a half month, which is why it is the midpoint of the two dates rather than a month count.

Alternatives for the default window (±1 year, ±3 months around the session) were rejected during exploration: the first puts most regular trainers straight into dense mode, the second hides the recent past when the newest session is opened. A date-range picker (From / To) was built first and then replaced: a budget plus the opened session already gives a window, and two date pickers cost a native module and a lot of screen for little. An axis spanning the whole window instead of the data (so a short history sits in the middle of a wide window) was considered and rejected: the axis stays first-to-last plotted session.

### 8. Service-layer changes (`src/services/tracking.ts`)

- `getExerciseHistory(planId, exerciseId, range?)` with `range?: UtcRange` adds `AND s.started_at >= ? AND s.started_at < ?`. This relies on stored instants all being fixed-width UTC ISO text, the same assumption the existing day and month reads make with `UtcRange`. `GraphsView` builds the range as `{ start: localDayRange(from).start, end: localDayRange(to).end }`. No schema change and no index change in this change.
- `getLatestExerciseSessionStart(planId, exerciseId, afterIso, untilIso): string | null` runs `SELECT MAX(s.started_at)` over completed sessions of the chain that have a recorded set of the exercise, with `started_at > ? AND started_at <= ?`. It replaces the chain-wide `getLatestChainSessionStart` first built in this change, so a session that does not contain the exercise never stops a graph's window.
- `hasExerciseHistory(planId, exerciseId): boolean` is a `SELECT 1 … LIMIT 1` over the same joins as the history, without range. `GraphsView` calls it once per exercise per `replay`, not per budget change, to tell "No recorded weights yet" from "No recorded weights in this period".
- `ExerciseProgressPoint` is unchanged.

`GraphsView` re-queries every exercise synchronously when the budget changes (one latest-session read and one history read per exercise; same cost model as today's mount). Making that asynchronous is the later async-DB change. Changing only the minimum cut or the switch needs no query.

### 9. Empty-state selection

Evaluated per exercise, in this order: no history in the chain → "No recorded weights yet"; no plotted point and the switch is on → "No recorded weights in this period"; no plotted point and the switch is off → "No recorded weights on this version in this period"; exactly one plotted point → "Not enough data"; otherwise the graph. `GraphsView` decides this from the plotted point count, so `ProgressGraph` never receives a single point and its single-session special cases are removed.

### 10. Period controls

A small `ChoiceChips` component (`src/components/choice-chips.tsx`): a labelled, wrapping row of pressable chips with one selected value, generic over the option type (`number`). The budget chips read "1 mo", "2 mo", "3 mo", "6 mo", "12 mo"; the minimum-cut chips read "7 d", "14 d", "30 d", "60 d". It uses only React Native views and `ThemedText`, so no native module and no development build are needed. Placement: below the "Include other versions" switch row, above the list.

## Risks / Trade-offs

- **Twice-a-week exercises open dense**: a 6-month window holds ~52 such sessions, above 40 → the default experience for regular trainers may be a plain line with a caption. Mitigation: the caption points to the budget control, `DENSE_SESSIONS` is a single constant to tune on real data, and 3 months is one tap away.
- **Graphs of one session can show different periods**: each exercise slides to its own last session, so two graphs side by side may not share an x range. Accepted: the user asked for per-graph windows, and each graph's date labels say what it covers.
- **Sessions close in time overlap on screen**: two sessions hours apart are a few pixels apart, so taps hit the nearer one and the other is hard to reach. Mitigation: ties go to the later session, and dragging the selection still reaches both; no minimum spacing is added because the user chose a linear axis.
- **A 30-day gap is drawn at full width but a longer one can shrink to a typical gap**: expected consequence of the cut rule; the gray line is what signals it.
- **Lexicographic comparison of `started_at`**: correct only while every writer uses `toISOString()`. The writers found in `src/services` do (confirmed in task 2.4).
- **Edge-label collision uses fixed widths**: a long locale month name could still overlap by a few pixels. Mitigation: widths are generous constants; the labels use the locale short month today and stay as they are.
- **Dotted line rhythm changes slightly** with merged paths (see decision 5). Accepted: not specified, and visually cleaner.
- **One latest-session read per exercise on every budget change**: synchronous like the history read itself; fine at plan sizes, revisited by the async-DB change.

## Migration Plan

No data migration. The change is additive: `getExerciseHistory`'s new parameter is optional, so existing callers (only `GraphsView`) keep working until updated. Rollback is reverting the commit. The date-picker work already committed in this change (dependency and `DateField`) is removed by tasks in group 7.

## Open Questions

- Final values of `DENSE_SESSIONS`, `CUT_FACTOR`, the default minimum cut and the budget and minimum-cut options after trying real data (the specs state 40 / 4 / 14 days and 1-2-3-6-12 months / 7-14-30-60 days as the current contract; changing them later is a spec edit).
