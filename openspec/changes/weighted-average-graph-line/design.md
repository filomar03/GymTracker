# Design

## Context

- `getExerciseHistory` (`src/services/history.ts`) returns one `ExerciseProgressPoint` per performed set, with `planVersionId`, `date`, `setIdx`, `reps` and `weight`. It only reads `performedSetsFrom`, which filters on `reps > 0`, so every point has reps ≥ 1.
- `aggregateHistory(history, ownPlanId)` (`src/utils/graph-points.ts`) groups consecutive points by `planVersionId@date` into one `GraphPoint { date, average, max, own }`. It keeps a running unweighted mean, `last.average += (w - last.average) / count`.
- The `average` value then feeds the axis (`weightAxis(lowestAverage, heaviest)`), the blue line, the red-offset rule and the "Average" tooltip. None of them care how it was computed.

## Goals / Non-Goals

**Goals:**
- The blue line is Σ(weight × reps) / Σreps per session.

**Non-Goals:**
- Renaming the series or the legend. Changing the Heaviest line, adding e1RM or volume graphs, or changing tooltip formatting and rounding.
- Moving the aggregation into SQL or the service layer. It stays a pure util, which keeps 100% `src/utils` coverage.

## Decisions

1. **Keep a running weighted sum in `aggregateHistory`.** For each group, track `volume` (Σ weight × reps) and `reps` (Σ reps), and set `average = volume / reps` after each point. These accumulators live in local variables next to the current `count`, so the `GraphPoint` shape stays as it is. It's the same single pass over the ordered history. Alternative: incremental weighted update `avg += (w − avg) × r / Σr`. It's equivalent, but the explicit sums are easier to read and test.
2. **No guard for Σreps = 0.** The history read never returns 0-rep sets (R-SES-HISTORY). Per the project's layering, the util can trust it, and a doc comment states the precondition. A defensive fallback would be dead code under the coverage rule.
3. **Spec text.** R-CMP-GRAPH-1 in `guidelines/SPEC-LLM-v2.md` changes "**blue** the average … weight of its sets (0 weights count)" to "**blue** the average weight of its sets weighted by reps (Σ weight × reps / Σ reps; 0 weights count)".

## Risks / Trade-offs

- [Visible shift] Existing graphs move for sessions with mixed rep counts. The lowest average can drop, which can lower the axis start by 5 kg. → That's intended, and nothing is stored.
- [Floating point] Weighted values like 2240/22 aren't exact decimals. → Tests compare with `toBeCloseTo`, and tooltips already format weights.
