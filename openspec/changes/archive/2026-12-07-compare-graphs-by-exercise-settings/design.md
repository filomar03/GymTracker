# Design

## Context

`getExerciseHistory` already joins `WorkoutExercise` but returns only the plan version. `aggregateHistory` makes one point per version and start time, with `own` driving solid/dotted lines, hollow dots and the current-session index. `GraphsView` owns each graph's selection.

## Goals / Non-Goals

**Goals:** comparison by settings, visible differences, no schema change.

**Non-Goals:** history across chains; seeds and feedback prefill (still by exercise id); normalising weights across rep ranges (e.g. estimated 1RM); marks on the plot where settings change.

## Decisions

- **The reference is the opened session's own plan exercise row** (via `SessionExercise.wk_ex_id`), so two blocks of one exercise get their own reference.
- **Strict filters history rows before aggregating; Flexible aggregates all rows.** A point matches only when every row in it matches; for a mixed point the line shows the first non-matching settings.
- **`GraphPoint.own` becomes `matches`, plus the point's settings and plan version.** The opened session is found by plan version and start time, no longer through `own`.
- **The window and the "any history" test ignore the mode**, as they ignored the switch, so changing it never moves a graph's dates.
- **The settings line lives in `GraphsView`**, which already knows the selection; the plot is untouched. Its wording is shared with the plan view's exercise line. Highlight: bold and accent, so it does not rest on colour alone.
- **`Segmented` and `ChoiceChips` accept string options.** `Toggle` has no other user and is deleted.
- **Messages:** with nothing plotted, Strict says "No recorded weights with these settings in this period"; Flexible keeps "No recorded weights in this period".

## Risks / Trade-offs

- [Any change of settings restarts the strict line, showing "Not enough data" until a second session] → intended; Flexible is one tap away. In the user's current data most carried-over exercises will restart, many only because RIR went from the upgrade's default 2 to 1.
- [The line wraps on narrow phones] → let it wrap; check on the phone.
- [Dense graphs have no selection, so differences show only as dotted lines] → accepted.
