import { useMemo } from "react";

import { getExerciseHistory, getLatestExerciseSessionStart, hasExerciseHistory } from "@/services/tracking";
import type { SessionReplay } from "@/services/types";
import { addMonths, localDaysRange, lookaheadEnd, startOfLocalDay, type UtcRange } from "@/utils/date";
import { aggregateHistory, type GraphPoint } from "@/utils/graph-points";

/** What the graphs tab needs to draw one exercise. */
export interface ExerciseGraph {
  name: string;
  /** Whether the exercise has any history, whatever the window. */
  hasHistory: boolean;
  /** The sessions inside the exercise's window, oldest first. */
  points: GraphPoint[];
}

/**
 * The window of an exercise's graph, `budget` calendar months wide: it ends
 * on the day of the exercise's latest completed session started after the
 * opened one and at most half the budget later, or on the opened session's
 * own day (today when unknown).
 */
function graphWindow(planId: number, exerciseId: number, budget: number, startedAt?: string): UtcRange {
  const start = startedAt ? new Date(startedAt) : new Date();
  const latest = getLatestExerciseSessionStart(
    planId,
    exerciseId,
    startedAt ?? start.toISOString(),
    lookaheadEnd(start, budget).toISOString(),
  );
  const to = startOfLocalDay(latest ? new Date(latest) : start);
  return localDaysRange(addMonths(to, -budget), to);
}

/** One entry per exercise of `replay`, in plan order, with its `budget`-month window plotted. */
export function useExerciseGraphs(replay: SessionReplay, budget: number, startedAt?: string): ExerciseGraph[] {
  // Whatever the window: tells "nothing in this period" from "nothing yet".
  const hasHistory = useMemo(
    () => replay.exercises.map((ex) => hasExerciseHistory(replay.planId, ex.exerciseId)),
    [replay],
  );
  const graphs = useMemo(
    () =>
      replay.exercises.map((ex) => ({
        name: ex.name,
        points: aggregateHistory(
          getExerciseHistory(
            replay.planId,
            ex.exerciseId,
            graphWindow(replay.planId, ex.exerciseId, budget, startedAt),
          ),
          replay.planId,
        ),
      })),
    [replay, budget, startedAt],
  );
  return graphs.map((graph, i) => ({ ...graph, hasHistory: hasHistory[i] }));
}
