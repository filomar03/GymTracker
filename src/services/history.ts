/**
 * Chain-scoped history reads (`session-tracking` capability).
 *
 * History is matched by `exercise_id` across every version of the plan's
 * chain and never leaks to other chains, even when they hold an exercise with
 * the same name (and therefore the same Exercise row). Only completed sessions
 * contribute: a session in progress never seeds itself.
 *
 * Public through `@/services/tracking`, which re-exports the functions screens
 * and tests use. `lastWeightsBySet` and `lastFeedbackIn` are for the services.
 */
import { all, get } from "@/db/client";
import type { UtcRange } from "@/utils/date";
import { getChainIds, placeholders } from "./chain";
import type { ExerciseProgressPoint } from "./types";

/** A query's shared `FROM … WHERE` text and the parameters it binds, in order. */
interface ChainQuery {
  from: string;
  params: number[];
}

/** The joins from `se` (SessionExercise) and the filter every history read shares. */
function chainScope(chainIds: number[]): string {
  return `JOIN WorkoutExercise we ON we.id = se.wk_ex_id
     JOIN Session s ON s.id = se.session_id
     WHERE s.workout_id IN (${placeholders(chainIds.length)})
       AND we.exercise_id = ?
       AND s.ended_at IS NOT NULL`;
}

/** `exerciseId`'s entries in the completed sessions of the chain, sets or not. */
function chainExercisesFrom(chainIds: number[], exerciseId: number): ChainQuery {
  return {
    from: `FROM SessionExercise se
     ${chainScope(chainIds)}`,
    params: [...chainIds, exerciseId],
  };
}

/** `exerciseId`'s recorded sets in the completed sessions of the chain. */
function chainSetsFrom(chainIds: number[], exerciseId: number): ChainQuery {
  return {
    from: `FROM SessionSet ss
     JOIN SessionExercise se ON se.id = ss.sess_ex_id
     ${chainScope(chainIds)}`,
    params: [...chainIds, exerciseId],
  };
}

/**
 * Like `chainSetsFrom`, without the sets that were not performed: 0 reps,
 * which is how completing a session early stores the sets left (at their
 * seed). The graph reads use it, so such sets neither move a session's
 * average or heaviest weight nor make an exercise count as tracked; seeds
 * still read every set, so an unperformed set carries its weight forward.
 */
function performedSetsFrom(chainIds: number[], exerciseId: number): ChainQuery {
  const { from, params } = chainSetsFrom(chainIds, exerciseId);
  return { from: `${from}\n       AND ss.reps > 0`, params };
}

/**
 * Most recent recorded weight per set index of `exerciseId` across `chainIds`.
 * Seeds come from completed sessions only (a session in progress never seeds
 * itself), 0 weights included: for each set index the newest session that
 * has it wins.
 */
export function lastWeightsBySet(chainIds: number[], exerciseId: number): Map<number, number> {
  const weights = new Map<number, number>();
  if (chainIds.length === 0) return weights;
  const { from, params } = chainSetsFrom(chainIds, exerciseId);
  const rows = all<{ set_idx: number; weight: number }>(
    `SELECT ss.set_idx, ss.weight
     ${from}
     ORDER BY s.started_at DESC, s.id DESC, ss.id DESC`,
    params,
  );
  for (const row of rows) {
    if (!weights.has(row.set_idx)) weights.set(row.set_idx, row.weight);
  }
  return weights;
}

/**
 * Feedback of the exercise in the most recent completed session of the chain
 * that contains it. That session's value wins even when it is null (the user
 * cleared it), so older feedback is never resurrected.
 */
export function lastFeedbackIn(chainIds: number[], exerciseId: number): string | null {
  if (chainIds.length === 0) return null;
  const { from, params } = chainExercisesFrom(chainIds, exerciseId);
  const row = get<{ feedback: string | null }>(
    `SELECT se.feedback
     ${from}
     ORDER BY s.started_at DESC, s.id DESC, se.id DESC
     LIMIT 1`,
    params,
  );
  return row?.feedback ?? null;
}

/**
 * Every performed set (reps > 0) of `exerciseId` across the whole chain of
 * `planId` (any version, matched by `exercise_id`), oldest session first, 0
 * weights included. Each point carries the plan version that owns it and the
 * exercise's settings in that version (from the set's own plan row), so the
 * graphs can match sessions by settings. Only
 * completed sessions contribute: a session in progress appears once completed.
 * With `range`, only sessions that started inside `[start, end)` contribute
 * (e.g. `localDaysRange` for whole local days); without it, the whole chain.
 */
export function getExerciseHistory(
  planId: number,
  exerciseId: number,
  range?: UtcRange,
): ExerciseProgressPoint[] {
  const chainIds = getChainIds(planId);
  if (chainIds.length === 0) return [];
  const { from, params } = performedSetsFrom(chainIds, exerciseId);
  // Text bounds compare as instants: the only writer of `started_at`
  // (`startSession`) stores `toISOString()`, and no seed path writes sessions.
  const inRange = range ? " AND s.started_at >= ? AND s.started_at < ?" : "";
  const rows = all<Omit<ExerciseProgressPoint, "settings"> & { planSets: number; planReps: number; rir: number; restSecs: number }>(
    `SELECT s.workout_id AS planVersionId, s.started_at AS date,
            ss.set_idx AS setIdx, ss.reps, ss.weight,
            we.sets AS planSets, we.reps AS planReps, we.rir, we.rest_secs AS restSecs
     ${from}${inRange}
     ORDER BY s.started_at ASC, s.id ASC, ss.set_idx ASC, ss.id ASC`,
    range ? [...params, range.start, range.end] : params,
  );
  return rows.map(({ planSets, planReps, rir, restSecs, ...point }) => ({
    ...point,
    settings: { sets: planSets, reps: planReps, rir, restSecs },
  }));
}

/**
 * Whether `exerciseId` has any performed set (reps > 0) in a completed session of
 * `planId`'s chain, whatever the date: tells "nothing in the range" from
 * "nothing at all".
 */
export function hasExerciseHistory(planId: number, exerciseId: number): boolean {
  const chainIds = getChainIds(planId);
  if (chainIds.length === 0) return false;
  const { from, params } = performedSetsFrom(chainIds, exerciseId);
  return (
    get<{ found: number }>(
      `SELECT 1 AS found
       ${from}
       LIMIT 1`,
      params,
    ) !== null
  );
}

/**
 * `started_at` of the most recent completed session of any version of
 * `planId`'s chain with a performed set (reps > 0) of `exerciseId` that started after
 * `afterIso` and no later than `untilIso`, or null when there is none.
 */
export function getLatestExerciseSessionStart(
  planId: number,
  exerciseId: number,
  afterIso: string,
  untilIso: string,
): string | null {
  const chainIds = getChainIds(planId);
  if (chainIds.length === 0) return null;
  const { from, params } = performedSetsFrom(chainIds, exerciseId);
  return (
    get<{ latest: string | null }>(
      `SELECT MAX(s.started_at) AS latest
       ${from}
         AND s.started_at > ? AND s.started_at <= ?`,
      [...params, afterIso, untilIso],
    )?.latest ?? null
  );
}

/**
 * The most recent recorded weight for that exact set index of the exercise
 * anywhere in the plan's chain (used to seed the slider), or null when the
 * chain has no history for it.
 */
export function lastWeightForSet(
  planId: number,
  exerciseId: number,
  setIdx: number,
): number | null {
  return lastWeightsBySet(getChainIds(planId), exerciseId).get(setIdx) ?? null;
}

/**
 * Feedback the chain's most recent completed session recorded for the
 * exercise (used to prefill the next session), or null.
 */
export function lastFeedbackForExercise(planId: number, exerciseId: number): string | null {
  return lastFeedbackIn(getChainIds(planId), exerciseId);
}
