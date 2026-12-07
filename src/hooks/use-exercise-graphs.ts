import { useMemo } from "react";

import { getExerciseHistory, getLatestExerciseSessionStart, hasExerciseHistory } from "@/services/tracking";
import type { ExerciseSettings, SessionReplay } from "@/services/types";
import { addMonths, localDaysRange, lookaheadEnd, startOfLocalDay, type UtcRange } from "@/utils/date";
import { aggregateHistory, matchHistory, type ExerciseMatch, type GraphPoint } from "@/utils/graph-points";

/** What the graphs tab needs to draw one exercise. */
export interface ExerciseGraph {
  name: string;
  /** The exercise's settings in the opened session: the reference points are matched against. */
  settings: ExerciseSettings;
  /** Whether the exercise has any history, whatever the window and the match. */
  hasHistory: boolean;
  /** The sessions inside the exercise's window that the match keeps, oldest first. */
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

/**
 * One entry per exercise of `replay`, in plan order, with its `budget`-month
 * window plotted as `match` asks: Strict keeps the sets recorded with the
 * exercise's settings in the opened session, Flexible keeps them all. The
 * window and "any history" ignore the match, so changing it moves no dates.
 */
export function useExerciseGraphs(
  replay: SessionReplay,
  budget: number,
  match: ExerciseMatch,
  startedAt?: string,
): ExerciseGraph[] {
  // Whatever the window: tells "nothing in this period" from "nothing yet".
  const hasHistory = useMemo(
    () => replay.exercises.map((ex) => hasExerciseHistory(replay.planId, ex.exerciseId)),
    [replay],
  );
  // Read once per window; the match only filters what was read.
  const histories = useMemo(
    () =>
      replay.exercises.map((ex) =>
        getExerciseHistory(replay.planId, ex.exerciseId, graphWindow(replay.planId, ex.exerciseId, budget, startedAt)),
      ),
    [replay, budget, startedAt],
  );
  return useMemo(
    () =>
      replay.exercises.map((ex, i) => ({
        name: ex.name,
        settings: ex.settings,
        hasHistory: hasHistory[i],
        points: aggregateHistory(matchHistory(histories[i], ex.settings, match), ex.settings),
      })),
    [replay, hasHistory, histories, match],
  );
}
