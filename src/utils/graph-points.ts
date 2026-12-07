import type { ExerciseProgressPoint, ExerciseSettings } from "@/services/types";

/** How the graphs pick the sessions they plot (R-SESS-3's "Exercise match"). */
export type ExerciseMatch = "strict" | "flexible";

/** One session of the exercise: the average and heaviest weight of its sets. */
export interface GraphPoint {
  /** ISO start time of the session. */
  date: string;
  /** The plan version that owns the session: with `date`, how the opened session is found. */
  planVersionId: number;
  /** Rep-weighted average weight; history has reps ≥ 1. */
  average: number;
  max: number;
  /**
   * The settings the session's sets were recorded with; for a session mixing
   * settings (an exercise held twice by the plan), the first that differs
   * from the reference.
   */
  settings: ExerciseSettings;
  /** True when every set of the session was recorded with the reference settings. */
  matches: boolean;
}

/** Whether `a` and `b` have the same sets, reps, RIR target and rest. */
export function sameSettings(a: ExerciseSettings, b: ExerciseSettings): boolean {
  return a.sets === b.sets && a.reps === b.reps && a.rir === b.rir && a.restSecs === b.restSecs;
}

/** The rows a graph plots in `match` mode: Strict keeps those recorded with the `reference` settings. */
export function matchHistory(
  history: ExerciseProgressPoint[],
  reference: ExerciseSettings,
  match: ExerciseMatch,
): ExerciseProgressPoint[] {
  return match === "strict" ? history.filter((h) => sameSettings(h.settings, reference)) : history;
}

/** What an exercise's entry shows instead of a graph, or null when it has a graph. */
export function entryMessage(hasHistory: boolean, plotted: number, match: ExerciseMatch): string | null {
  if (!hasHistory) return "No recorded weights yet";
  if (plotted === 0) {
    return match === "strict" ? "No recorded weights with these settings in this period" : "No recorded weights in this period";
  }
  return plotted === 1 ? "Not enough data" : null;
}

/**
 * One point per session (average and heaviest recorded weight), oldest
 * first. Points of the same plan version and start time are one session.
 * The average is weighted by reps: Σ(weight × reps) / Σreps. History only
 * holds performed sets (reps ≥ 1, R-SES-HISTORY), so Σreps is never 0. A
 * session matches when every one of its sets was recorded with the
 * `reference` settings.
 */
export function aggregateHistory(history: ExerciseProgressPoint[], reference: ExerciseSettings): GraphPoint[] {
  const points: GraphPoint[] = [];
  let lastKey = "";
  let volume = 0;
  let reps = 0;
  for (const h of history) {
    const key = `${h.planVersionId}@${h.date}`;
    const matches = sameSettings(h.settings, reference);
    if (key === lastKey) {
      const last = points[points.length - 1];
      volume += h.weight * h.reps;
      reps += h.reps;
      last.average = volume / reps;
      last.max = Math.max(last.max, h.weight);
      // A mixed session shows the first settings that differ.
      if (last.matches && !matches) last.settings = h.settings;
      last.matches &&= matches;
    } else {
      points.push({
        date: h.date,
        planVersionId: h.planVersionId,
        average: h.weight,
        max: h.weight,
        settings: h.settings,
        matches,
      });
      lastKey = key;
      volume = h.weight * h.reps;
      reps = h.reps;
    }
  }
  return points;
}
