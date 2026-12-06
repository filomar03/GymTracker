# Proposal

## Why

The blue "Average" line of the progress graphs (R-CMP-GRAPH-1, R-SESS-3) is today the plain mean of a session's set weights. A heavy single or a light warm-up set moves it as much as a full working set does. Weighting each set by its reps makes the line read as "the average weight per rep lifted", which follows the work actually done. It also stops it from half-repeating the red "Heaviest" line, which already shows the top set.

## What Changes

- A session's average becomes the rep-weighted mean of its performed sets: Σ(weight × reps) / Σreps. Example: 100 kg × 10, 100 kg × 10, 120 kg × 2 → 101.8 kg, instead of 106.7 kg.
- Nothing else changes:
  - The Heaviest line, legend, tooltip labels ("Average"), axis rules (which still use the lowest plotted average) and the opened-session dots stay as they are.
  - Sets with 0 reps are already left out of the graph history (R-SES-HISTORY), so the total reps of a plotted session is always ≥ 1.
  - 0 kg sets still count, weighted by their reps.
- Existing graphs redraw with the new values. No data or schema change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `progress-and-navigation`: in "Graphs view", the blue line is the rep-weighted average weight of the session's sets. The "Average and heaviest lines" and "Zero weights count" scenarios now state reps, and a scenario with unequal reps is added.

## Impact

- Code: `src/utils/graph-points.ts` (`aggregateHistory` and its doc comment). Callers (`src/hooks/use-exercise-graphs.ts`) are unchanged, because `ExerciseProgressPoint` already carries `reps`.
- Tests: U-16 in `__tests__/components/helpers.test.ts` and its entry in `guidelines/test catalog`.
- Docs: R-CMP-GRAPH-1 in `guidelines/SPEC-LLM-v2.md`. `guidelines/db_schema` stays as it is.
