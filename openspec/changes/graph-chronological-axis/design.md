# Design

## Context

`ProgressGraph` (`src/components/progress-graph.tsx`) maps session `i` of `n` to `x = i / (n - 1)`, draws two `<Line>` elements per segment per series, and finds the tapped/dragged session with index arithmetic (`round(px / plotW * (n - 1))`). `GraphsView` (`src/components/graphs-view.tsx`) loads every set of each exercise across the chain once per `replay` (`getExerciseHistory`, synchronous `expo-sqlite`), aggregates sets into one point per session, and filters by the "Include other versions" switch. `started_at` is stored as a UTC ISO text written by `toISOString()` (fixed width), and `src/utils/date.ts` already converts local days to UTC `[start, end)` bounds (`localDayRange`, `UtcRange`) for the day and month reads. See proposal.md for motivation and the specs for behaviour.

Constraints: horizontal drags in a normal plot area must keep beating the tab pager (the plot area's pan gesture activates at 10 px, the pager at 15 px); a dense graph must not mount that gesture at all; Expo SDK 58 (`package.json`), so new native modules must be Expo-compatible (`npx expo install`).

## Goals / Non-Goals

**Goals:**
- Keep the time-scale, cut and nearest-session logic in pure functions, apart from the SVG component, so they can be tested without rendering.
- One drawing path for lines in normal and dense graphs.
- Default range logic and range filtering behind the service layer, as the specs require (R-LAYER-2: screens never query directly).

**Non-Goals:**
- Async or chunked loading, per-session SQL aggregation, list virtualisation: a later async-DB change.
- Remembering the range between visits, per-graph ranges, a "today" end for the axis.
- Tuning `DENSE_SESSIONS`, `CUT_MIN_DAYS` and `CUT_FACTOR` on real data.

## Decisions

### 1. Time scale as a pure helper: `src/utils/graph-time.ts`

`layoutTimeline(times: number[]): { x: number[]; cuts: number[] }` takes the sessions' start times (ms, oldest first) and returns each session's position as a fraction `0..1` of the plot width plus the indices `i` whose gap `i → i+1` is cut.

```
gapDays[i]   = (t[i+1] - t[i]) / 86_400_000
typical      = max(median(gapDays), 1)
cut[i]       = gapDays[i] > max(CUT_MIN_DAYS = 14, CUT_FACTOR = 4 * typical)
width[i]     = cut[i] ? typical : gapDays[i]
x[0] = 0;  x[i+1] = x[i] + width[i] / sum(width)
```

- The median of an even number of gaps is the mean of the two middle ones. With two gaps or fewer the formula can never cut (shown in the spec as "three sessions or fewer"), so no special case is coded.
- `sum(width) = 0` (a single session, or every session at the same instant) → all `x = 0.5`.
- The component maps the fraction to pixels: `PAD.left + x * plotW`.
- Alternative considered, a fixed-pixel cut and a 30-day threshold: rejected during exploration, because an infrequent trainer gets a cut at every gap and cuts have no upper bound on the width they take. The median keeps the rule relative to the user's own cadence, and the 14-day floor stops a frequent trainer's short break from being marked.
- `CUT_MIN_DAYS`, `CUT_FACTOR` and `DENSE_SESSIONS` are named constants next to the code that uses them.

### 2. Nearest session by x

`nearestIndex(x: number[], fraction: number): number` scans the fractions (at most `DENSE_SESSIONS` of them in a normal graph) and returns the nearest, preferring the later one on a tie. The tap handler and the drag callbacks keep calling `latest.current.nearest(px)`; only that function changes, so the gesture setup (built once, reading through `latest`) is untouched.

### 3. Cuts are drawn, never hidden by the lines

A cut is a vertical `Line` at the midpoint of the gap, from the top of the plot to the baseline, in `theme.textSecondary` at reduced opacity, `strokeDasharray="2,4"`. It is drawn before the series so the data stays on top. Both series continue across the cut unchanged. Cuts do not affect `yMax`, the y scale or tooltip placement; `placeTooltips` already clamps horizontally.

### 4. Date tooltip on the axis

Drawn in the bottom padding on the same baseline as the edge date labels (`y = HEIGHT - 8`):

- Text `dd/mm/yy` from a new `formatShortDate(iso)` in `src/utils/date.ts` (local day, fixed format).
- Centre `x(selected)` clamped so the text stays within `[PAD.left, width - PAD.right]` (width constant, `DATE_LABEL_WIDTH`).
- A vertical connector from just above the label to `min(redY, blueY)`, drawn before the tooltips so their boxes cover it.
- The first / last edge label is not rendered when its estimated horizontal span (`EDGE_LABEL_WIDTH`, anchored as today) intersects the date's. Both widths are constants: `react-native-svg` has no text measurement, and the labels have a fixed format.

### 5. Lines as paths, one drawing code path

For each series build two `d` strings: segments whose two ends are `own` (solid) and all others (dotted, `strokeDasharray="2,5"`, round caps). Consecutive segments of the same class share one subpath (`M … L … L …`). A graph therefore has at most four path elements regardless of session count, replacing `2 × (n - 1)` `<Line>` elements. Dense and normal graphs use the same builder. A side effect worth knowing: dotted runs now keep one dash rhythm along the run instead of restarting at every segment.

### 6. Dense mode inside `ProgressGraph`

`const dense = points.length > DENSE_SESSIONS` (40). `ProgressGraph` receives the already filtered points, so "dense" automatically follows the range and switch. When dense:

- cuts are not computed (`x` comes from the same helper with `cuts` ignored, and widths uncapped: the helper takes a `{ cut: boolean }` option);
- the `GestureDetector` / `Pressable` overlay is not mounted, which is also what lets the tab pager take horizontal swipes (the spec exception) and lets the list scroll;
- tooltips, selected dots, the date tooltip and cut lines are skipped, and `selected` is ignored;
- dots: only `currentIndex`, through the existing `hasDots`;
- a caption `ThemedText` under the SVG.

`GraphsView` needs no dense logic. A stale `selected` value is harmless because every range or switch change already clears it.

### 7. Range state and default in `GraphsView`

State is `{ from: Date; to: Date }` local-midnight days, initialised once per mounted view (so it resets whenever the screen is opened, like the switch; both tabs stay mounted, so tab switches keep it).

Default, from `S` = the opened session's start (`startedAt`; today when absent):

```
until = S + 3 calendar months                         (same time of day)
last  = getLatestChainSessionStart(planId, S, until)  (null when none)
to    = local day of (last ?? S)
from  = to - 6 calendar months                        (day of month clamped, e.g. 31 Aug → 28/29 Feb)
```

A small `addMonths(date, n)` helper lives in `src/utils/date.ts` next to `localMidnight`. Calendar-month arithmetic uses local time, so the result matches what the user sees.

Alternatives for the default window (±1 year, ±3 months around the session) were rejected during exploration: the first puts most regular trainers straight into dense mode, the second hides the recent past when the newest session is opened.

### 8. Service-layer changes (`src/services/tracking.ts`)

- `getExerciseHistory(planId, exerciseId, range?)` with `range?: UtcRange` adds `AND s.started_at >= ? AND s.started_at < ?`. This relies on stored instants all being fixed-width UTC ISO text, the same assumption the existing day and month reads make with `UtcRange`. `GraphsView` builds the range as `{ start: localDayRange(from).start, end: localDayRange(to).end }`. No schema change and no index change in this change.
- `getLatestChainSessionStart(planId, afterIso, untilIso): string | null` runs `SELECT MAX(started_at)` over completed sessions of the chain with `started_at > ? AND started_at <= ?`.
- `hasExerciseHistory(planId, exerciseId): boolean` is a `SELECT 1 … LIMIT 1` over the same joins as the history, without range. `GraphsView` calls it once per exercise per `replay`, not per range change, to tell "No recorded weights yet" from "No recorded weights in this range".
- `ExerciseProgressPoint` is unchanged.

`GraphsView` re-queries every exercise synchronously when the range changes (same cost model as today's mount). Making that asynchronous is the later async-DB change.

### 9. Empty-state selection

Evaluated per exercise, in this order: no history in the chain → "No recorded weights yet"; no plotted point and the switch is on → "No recorded weights in this range"; no plotted point and the switch is off → "No recorded weights on this version in this range". The old "No recorded weights on this version" text is replaced, since the range is now part of why nothing shows.

### 10. Date controls

`@react-native-community/datetimepicker`, installed with `npx expo install` (the Expo docs list it for SDK 58 and in Expo Go). A small `DateField` component (`src/components/date-field.tsx`) hides the platform difference: iOS renders the compact picker inline, Android opens the dialog from a pressable showing the date. The From field's `maximumDate` is the To date and the To field's `minimumDate` is the From date, which is how "dates cannot cross" is enforced. Exact props are taken from the library README during implementation; the docs page for SDK 58 only covers installation.

## Risks / Trade-offs

- **Twice-a-week exercises open dense**: a 6-month window holds ~52 such sessions, above 40 → the default experience for regular trainers may be a plain line with a caption. Mitigation: `DENSE_SESSIONS` is a single constant to tune on real data, and the caption tells users to narrow the range.
- **Sessions close in time overlap on screen**: two sessions hours apart are a few pixels apart, so taps hit the nearer one and the other is hard to reach. Mitigation: ties go to the later session, and dragging the selection still reaches both; no minimum spacing is added because the user chose a linear axis.
- **A 30-day gap is drawn at full width but a longer one can shrink to a typical gap**: expected consequence of the cut rule; the gray line is what signals it.
- **Lexicographic comparison of `started_at`**: correct only while every writer uses `toISOString()`. The writers found in `src/services` do; the seed path should be confirmed in the tasks.
- **Edge-label collision uses fixed widths**: a long locale month name could still overlap by a few pixels. Mitigation: widths are generous constants; the labels use the locale short month today and stay as they are.
- **Dotted line rhythm changes slightly** with merged paths (see decision 5). Accepted: not specified, and visually cleaner.
- **Native module**: the picker is Expo-bundled, so Expo Go works; no development build is required.

## Migration Plan

No data migration. The change is additive: `getExerciseHistory`'s new parameter is optional, so existing callers (only `GraphsView`) keep working until updated. Rollback is reverting the commit.

## Open Questions

- Final values of `DENSE_SESSIONS`, `CUT_MIN_DAYS` and `CUT_FACTOR` after trying real data (the specs state 40 / 14 / 4 as the current contract; changing them later is a spec edit).
