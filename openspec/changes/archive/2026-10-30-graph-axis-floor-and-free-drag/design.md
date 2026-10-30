# Design

## Context

`ProgressGraph` (`src/components/progress-graph.tsx`) maps weight to height with `y(w) = PAD.top + (1 - w / yMax) * plotH`, so 0 kg is hard-wired as the baseline (`y(0)` also ends the cut lines) and the ticks are `[0, yMax / 2, yMax]`. Its drag gesture (`usePanGesture`, activation at 10 px horizontally, fail at 10 px vertically) records where the finger came down and, on activation, only follows the finger when that point was nearest to the already selected session (`dragAt = -1` otherwise). See proposal.md for motivation and the delta spec for behaviour. The "Graphs view" requirement being edited is the one rewritten by the in-flight `graph-chronological-axis` change.

## Goals / Non-Goals

**Goals:**
- Keep the axis range in one pure function so its edge cases can be tested without rendering.
- Make the drag start unconditional without changing how taps, vertical scrolling or dense graphs behave.

**Non-Goals:**
- Per-graph or user-chosen axis ranges, a broken-axis marker, or changing the top rule.
- Changing tooltip placement, the 10 px / 15 px activation race with the tab pager, or the dense graph's lack of touch handling.

## Decisions

### 1. Axis range as a pure helper: `src/utils/graph-axis.ts`

`weightAxis(lowestAverage, heaviest): { min: number; max: number }`:

```
min = max(0, 5 * (ceil(round3(lowestAverage) / 5) - 1))   // strictly below, never negative
max = 5 * (floor(heaviest / 5) + 1)                          // as today
```

- "Strictly below" mirrors the top rule: the lowest point never sits on the baseline, and an exact multiple (60) goes down to 55. The request said "closest smaller multiple"; read as strict for symmetry with the top (assumption, easy to relax to `floor`).
- The reference value is the lowest **average** over the plotted points: the blue line is always at or below the red one, so it is the lowest drawn point.
- `round3` (weights are stored to 3 decimals) keeps a running average such as 59.99999999 from being treated differently from 60.
- `min < max` always holds: `min < lowestAverage <= heaviest < max`, or `0 < 5`.
- Alternative considered, `floor(lowest / 5) * 5`: simpler, but a lowest weight of exactly 60 would put its point on the baseline.

### 2. Height mapping and labels

`y(w) = PAD.top + (1 - (w - min) / (max - min)) * plotH`; the baseline is `y(min)`, the ticks `[min, (min + max) / 2, max]`, and the cut lines run to `y(min)`. The 3 px red offset and tooltip placement already work from pixel positions, so they are unchanged. Nothing is plotted below `min` because `min` is below every average.

### 3. Drag selects on start

The existing gesture config stays (activation, fail offsets, `runOnJS`). `onActivate` now selects the session nearest to the finger-down x unconditionally (calling `onSelectedChange` when it differs from the current selection) and `onUpdate` follows the nearest session as today; the `dragAt = -1` guard disappears. The finger-down x is used rather than the position at activation (10 px later) so a drag starts on the session the user touched, as a tap would.

A drag still never fires `onPress`, so ending a drag on the selected session does not close it. Dense graphs still mount no gesture, so their swipes keep switching tabs.

## Risks / Trade-offs

- **Truncated axis exaggerates change**: a baseline at 60 kg makes a 2 kg gain look large, and bars of meaning (zero) are gone → the baseline label is always drawn and the spec makes the range deterministic.
- **Drag on a session near the finger changes selection immediately**: a user who wanted to scroll horizontally elsewhere cannot start from the plot area, but the plot area already blocked tab swipes before → unchanged.
- **Verification of the drag**: injected `adb input` drags did not move the selection even on the committed graph during the previous change, so emulator scripts may not prove this → verify with a real finger (or a gesture-handler test once `add-test-suite` lands) and say so if it could not be driven.
- **Overlap with `graph-chronological-axis`**: both edit "Graphs view"; archive that change first (see proposal).
