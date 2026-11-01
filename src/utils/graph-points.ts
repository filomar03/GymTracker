import type { ExerciseProgressPoint } from "@/services/types";

/** One session of the exercise: the average and heaviest weight of its sets. */
export interface GraphPoint {
  /** ISO start time of the session. */
  date: string;
  average: number;
  max: number;
  /** True when the session belongs to the viewed session's plan version. */
  own: boolean;
}

/** What an exercise's entry shows instead of a graph, or null when it has a graph. */
export function entryMessage(hasHistory: boolean, plotted: number, includeOther: boolean): string | null {
  if (!hasHistory) return "No recorded weights yet";
  if (plotted === 0) {
    return includeOther ? "No recorded weights in this period" : "No recorded weights on this version in this period";
  }
  return plotted === 1 ? "Not enough data" : null;
}

/**
 * One point per session (average and heaviest recorded weight), oldest
 * first. Points of the same plan version and start time are one session.
 */
export function aggregateHistory(
  history: ExerciseProgressPoint[],
  ownPlanId: number,
): GraphPoint[] {
  const points: GraphPoint[] = [];
  let lastKey = "";
  let count = 0;
  for (const h of history) {
    const key = `${h.planVersionId}@${h.date}`;
    if (key === lastKey) {
      const last = points[points.length - 1];
      count++;
      last.average += (h.weight - last.average) / count;
      last.max = Math.max(last.max, h.weight);
    } else {
      points.push({ date: h.date, average: h.weight, max: h.weight, own: h.planVersionId === ownPlanId });
      lastKey = key;
      count = 1;
    }
  }
  return points;
}
