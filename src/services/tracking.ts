/**
 * TrackingService: sessions and history (SPEC §4.2, `session-tracking`
 * capability).
 *
 * Owns the session lifecycle (start / record / complete / delete), the single
 * in-progress session rule, tracking state seeded from chain history, and the
 * progress reads. Returns screen-ready view models; screens never query.
 *
 * Conventions (design.md decisions 4 and 7):
 * - Timestamps are stored as UTC ISO-8601 text from `new Date().toISOString()`
 *   (fixed width, so comparing the text compares the instants) and leave the
 *   service unchanged. A session's day is the local calendar day (device
 *   timezone) of its `started_at`, never the UTC date in the text.
 * - Every `SessionSet` holds a weight from the moment its session starts (the
 *   history seed, else 0); 0 is a recorded weight like any other and counts
 *   as history. Weights are stored rounded to 3 decimals.
 */
import { all, get, run, transaction } from "@/db/client";
import {
  deleteRow,
  getPlanWithExercises,
  getRow,
  getSessionWithSets,
  insertRow,
  updateRow,
} from "@/db/repositories";
import { localDateKey, localDayRange, localMonthRange, type UtcRange } from "@/utils/date";
import { getChainIds, placeholders, sessionDurationSeconds } from "./chain";
import type {
  ExerciseProgressPoint,
  InProgressSession,
  SessionReplay,
  SessionSummary,
  TrackingExercise,
  TrackingSet,
  TrackingState,
} from "./types";
import { runDeferredHardDelete } from "./workout";

// ---------------------------------------------------------------------------
// Weights
// ---------------------------------------------------------------------------

/** `weight` rounded to the 3 decimals that are stored. */
function roundWeight(weight: number): number {
  return Math.round(weight * 1000) / 1000;
}

/** Slider range with an empty seed: 0 cannot be scaled by ± 50 %. */
const ZERO_SEED_MAX = 100;

/**
 * The tracking slider's range around a seed: seed ± 50 %, or 0 … 100 for a
 * zero seed. Pure; the tracking screen uses it for seeds typed on screen.
 */
export function sliderRange(seed: number): { min: number; max: number } {
  return seed > 0 ? { min: seed * 0.5, max: seed * 1.5 } : { min: 0, max: ZERO_SEED_MAX };
}

// ---------------------------------------------------------------------------
// Session in progress
// ---------------------------------------------------------------------------

/**
 * The single in-progress session (the one without `ended_at`), or null. At
 * most one can exist; `startSession` refuses to create another.
 */
export function sessionInProgress(): InProgressSession | null {
  return get<InProgressSession>(
    `SELECT s.id, s.workout_id AS planId, p.title AS planTitle, s.started_at AS startedAt
     FROM Session s
     JOIN WorkoutPlan p ON p.id = s.workout_id
     WHERE s.ended_at IS NULL
     ORDER BY s.started_at DESC, s.id DESC
     LIMIT 1`,
  );
}

// ---------------------------------------------------------------------------
// Chain-scoped history
//
// History is matched by `exercise_id` across every version of the plan's
// chain and never leaks to other chains, even when they hold an exercise with
// the same name (and therefore the same Exercise row).
// ---------------------------------------------------------------------------

/**
 * Most recent recorded weight per set index of `exerciseId` across `chainIds`.
 * Seeds come from completed sessions only (a session in progress never seeds
 * itself), 0 weights included: for each set index the newest session that
 * has it wins.
 */
function lastWeightsBySet(chainIds: number[], exerciseId: number): Map<number, number> {
  const weights = new Map<number, number>();
  if (chainIds.length === 0) return weights;
  const rows = all<{ set_idx: number; weight: number }>(
    `SELECT ss.set_idx, ss.weight
     FROM SessionSet ss
     JOIN SessionExercise se ON se.id = ss.sess_ex_id
     JOIN WorkoutExercise we ON we.id = se.wk_ex_id
     JOIN Session s ON s.id = se.session_id
     WHERE s.workout_id IN (${placeholders(chainIds.length)})
       AND we.exercise_id = ?
       AND s.ended_at IS NOT NULL
     ORDER BY s.started_at DESC, s.id DESC, ss.id DESC`,
    [...chainIds, exerciseId],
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
function lastFeedbackIn(chainIds: number[], exerciseId: number): string | null {
  if (chainIds.length === 0) return null;
  const row = get<{ feedback: string | null }>(
    `SELECT se.feedback
     FROM SessionExercise se
     JOIN WorkoutExercise we ON we.id = se.wk_ex_id
     JOIN Session s ON s.id = se.session_id
     WHERE s.workout_id IN (${placeholders(chainIds.length)})
       AND we.exercise_id = ?
       AND s.ended_at IS NOT NULL
     ORDER BY s.started_at DESC, s.id DESC, se.id DESC
     LIMIT 1`,
    [...chainIds, exerciseId],
  );
  return row?.feedback ?? null;
}

/**
 * Every set of `exerciseId` across the whole chain of `planId` (any
 * version, matched by `exercise_id`), oldest session first, 0 weights
 * included. Each point carries the plan version that owns it so the graph can
 * draw the plan's own version solid and the rest of the chain dotted. Only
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
  // Text bounds compare as instants: the only writer of `started_at`
  // (`startSession`) stores `toISOString()`, and no seed path writes sessions.
  const inRange = range ? " AND s.started_at >= ? AND s.started_at < ?" : "";
  return all<ExerciseProgressPoint>(
    `SELECT s.workout_id AS planVersionId, s.started_at AS date,
            ss.set_idx AS setIdx, ss.reps, ss.weight
     FROM SessionSet ss
     JOIN SessionExercise se ON se.id = ss.sess_ex_id
     JOIN WorkoutExercise we ON we.id = se.wk_ex_id
     JOIN Session s ON s.id = se.session_id
     WHERE s.workout_id IN (${placeholders(chainIds.length)})
       AND we.exercise_id = ?
       AND s.ended_at IS NOT NULL${inRange}
     ORDER BY s.started_at ASC, s.id ASC, ss.set_idx ASC, ss.id ASC`,
    range ? [...chainIds, exerciseId, range.start, range.end] : [...chainIds, exerciseId],
  );
}

/**
 * Whether `exerciseId` has any recorded set in a completed session of
 * `planId`'s chain, whatever the date: tells "nothing in the range" from
 * "nothing at all".
 */
export function hasExerciseHistory(planId: number, exerciseId: number): boolean {
  const chainIds = getChainIds(planId);
  if (chainIds.length === 0) return false;
  return (
    get<{ found: number }>(
      `SELECT 1 AS found
       FROM SessionSet ss
       JOIN SessionExercise se ON se.id = ss.sess_ex_id
       JOIN WorkoutExercise we ON we.id = se.wk_ex_id
       JOIN Session s ON s.id = se.session_id
       WHERE s.workout_id IN (${placeholders(chainIds.length)})
         AND we.exercise_id = ?
         AND s.ended_at IS NOT NULL
       LIMIT 1`,
      [...chainIds, exerciseId],
    ) !== null
  );
}

/**
 * `started_at` of the most recent completed session of any version of
 * `planId`'s chain with a recorded set of `exerciseId` that started after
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
  return (
    get<{ latest: string | null }>(
      `SELECT MAX(s.started_at) AS latest
       FROM SessionSet ss
       JOIN SessionExercise se ON se.id = ss.sess_ex_id
       JOIN WorkoutExercise we ON we.id = se.wk_ex_id
       JOIN Session s ON s.id = se.session_id
       WHERE s.workout_id IN (${placeholders(chainIds.length)})
         AND we.exercise_id = ?
         AND s.ended_at IS NOT NULL
         AND s.started_at > ? AND s.started_at <= ?`,
      [...chainIds, exerciseId, afterIso, untilIso],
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

// ---------------------------------------------------------------------------
// Session lifecycle
// ---------------------------------------------------------------------------

/**
 * Start tracking an active plan and return the new session id.
 *
 * The session mirrors the plan: one SessionExercise per plan exercise in
 * position order, and one SessionSet per set (`set_idx` 1..n) carrying the
 * target reps and that set's history seed as its weight (R-SES-SEED, 0
 * included), or 0 when it has none. Each SessionExercise starts
 * with the chain's last feedback for that exercise, so a prefilled value the
 * user never touches is persisted as-is, and clearing it stays distinguishable
 * from never having edited it. Everything is written in one transaction.
 *
 * Throws while any session is in progress (no session is created), and unless
 * `planId` is an active plan.
 */
export function startSession(planId: number): number {
  return transaction(() => {
    const inProgress = sessionInProgress();
    if (inProgress) {
      throw new Error(
        `Cannot start a session: session ${inProgress.id} ("${inProgress.planTitle}") is still in progress`,
      );
    }
    const found = getPlanWithExercises(planId);
    if (!found) throw new Error(`Cannot start a session: plan ${planId} does not exist`);
    if (found.plan.hidden !== 0) {
      throw new Error(`Cannot start a session: plan ${planId} is archived, only active plans can be tracked`);
    }

    const chainIds = getChainIds(planId);
    const sessionId = insertRow("Session", {
      workout_id: planId,
      started_at: new Date().toISOString(),
      ended_at: null,
    });
    for (const exercise of found.exercises) {
      const seeds = lastWeightsBySet(chainIds, exercise.exercise_id);
      const sessionExerciseId = insertRow("SessionExercise", {
        session_id: sessionId,
        wk_ex_id: exercise.id,
        feedback: lastFeedbackIn(chainIds, exercise.exercise_id),
      });
      for (let setIdx = 1; setIdx <= exercise.sets; setIdx++) {
        insertRow("SessionSet", {
          sess_ex_id: sessionExerciseId,
          set_idx: setIdx,
          reps: exercise.reps,
          weight: seeds.get(setIdx) ?? 0,
        });
      }
    }
    return sessionId;
  });
}

// ---------------------------------------------------------------------------
// Recording
// ---------------------------------------------------------------------------

/**
 * Id of the SessionExercise at 1-based `position` in the session's plan order
 * (the order of `TrackingState.exercises` / `SessionReplay.exercises`).
 */
function findSessionExerciseId(sessionId: number, position: number): number {
  if (!getRow("Session", sessionId)) throw new Error(`Session ${sessionId} does not exist`);
  const rows = all<{ id: number }>(
    `SELECT se.id
     FROM SessionExercise se
     JOIN WorkoutExercise we ON we.id = se.wk_ex_id
     WHERE se.session_id = ?
     ORDER BY we.position ASC, se.id ASC`,
    [sessionId],
  );
  const row = Number.isInteger(position) ? rows[position - 1] : undefined;
  if (!row) throw new Error(`Session ${sessionId} has no exercise at position ${position}`);
  return row.id;
}

/**
 * Record reps and/or weight for one set of a session, addressed by exercise
 * `position` (1-based, plan order) and `setIdx` (1-based). Works on a session
 * in progress and on a completed one (editing a replay). 0 is a valid weight;
 * weights are stored rounded to 3 decimals. Throws on an unknown session /
 * exercise / set or an invalid value, writing nothing.
 */
export function updateSet(
  sessionId: number,
  position: number,
  setIdx: number,
  patch: { reps?: number; weight?: number },
): void {
  if (patch.reps !== undefined && (!Number.isInteger(patch.reps) || patch.reps < 0)) {
    throw new Error(`Reps must be a whole number of 0 or more, got ${patch.reps}`);
  }
  if (patch.weight !== undefined && (!Number.isFinite(patch.weight) || patch.weight < 0)) {
    throw new Error(`Weight must be 0 or more, got ${patch.weight}`);
  }
  const sessionExerciseId = findSessionExerciseId(sessionId, position);
  const set = get<{ id: number }>(
    "SELECT id FROM SessionSet WHERE sess_ex_id = ? AND set_idx = ?",
    [sessionExerciseId, setIdx],
  );
  if (!set) {
    throw new Error(`Session ${sessionId} exercise ${position} has no set ${setIdx}`);
  }
  updateRow("SessionSet", set.id, {
    reps: patch.reps,
    weight: patch.weight === undefined ? undefined : roundWeight(patch.weight),
  });
}

/**
 * Record the feedback of one exercise of a session (`position` as in
 * `updateSet`). Null, or text that is empty / only whitespace, clears it;
 * anything else is stored exactly as given.
 */
export function setFeedback(
  sessionId: number,
  position: number,
  feedback: string | null,
): void {
  const sessionExerciseId = findSessionExerciseId(sessionId, position);
  updateRow("SessionExercise", sessionExerciseId, {
    feedback: feedback === null || feedback.trim() === "" ? null : feedback,
  });
}

// ---------------------------------------------------------------------------
// Completion and deletion
// ---------------------------------------------------------------------------

/**
 * Complete a session: `ended_at` is set to now. Completing a session that is
 * already completed keeps its original end time. Throws when the session does
 * not exist.
 *
 * Whether to ask the user for confirmation first (timers not consumed) is up
 * to the caller; this only ends the session. Feedback is
 * left exactly as recorded, so a prefilled value the user never touched is
 * kept.
 */
export function completeSession(sessionId: number): void {
  const session = getRow("Session", sessionId);
  if (!session) throw new Error(`Session ${sessionId} does not exist`);
  if (session.ended_at !== null) return;
  updateRow("Session", sessionId, { ended_at: new Date().toISOString() });
}

/**
 * Delete a session together with everything recorded in it (this is also how
 * the in-progress session is discarded). If that leaves a hidden plan with no
 * tracked session and no child, the plan can no longer satisfy the chain
 * invariant, so it is hard-deleted automatically, walking up the chain until
 * an ancestor that still has a session remains (deferred hard delete). One
 * transaction. Throws when the session does not exist.
 */
export function deleteSession(sessionId: number): void {
  transaction(() => {
    const session = getRow("Session", sessionId);
    if (!session) throw new Error(`Session ${sessionId} does not exist`);
    run(
      `DELETE FROM SessionSet
       WHERE sess_ex_id IN (SELECT id FROM SessionExercise WHERE session_id = ?)`,
      [sessionId],
    );
    run("DELETE FROM SessionExercise WHERE session_id = ?", [sessionId]);
    deleteRow("Session", sessionId);
    runDeferredHardDelete(session.workout_id);
  });
}

// ---------------------------------------------------------------------------
// Tracking state
// ---------------------------------------------------------------------------

/**
 * Ready-to-render tracking screen state for a plan, or null when the plan does
 * not exist.
 *
 * Per set: the target reps and the current reps (the target until recorded),
 * the weight (what the session holds, else the history seed, else 0),
 * `hasHistory`, the seed (when there is history) and the slider bounds
 * (`sliderRange(seed ?? 0)`), and the rest-timer data
 * (`restSecs`, `isLast`). The seed is the most
 * recent recorded weight of that exercise and set index anywhere in the
 * plan's chain, from completed sessions only, so the bounds stay put while the
 * current session is being edited.
 *
 * Per exercise: the feedback, prefilled from the chain's last session.
 *
 * When the in-progress session belongs to this plan, its recorded reps,
 * weights and feedback are overlaid, so resuming shows exactly what was
 * entered. Otherwise this is the state a new session would start from.
 */
export function getTrackingState(planId: number): TrackingState | null {
  const found = getPlanWithExercises(planId);
  if (!found) return null;
  const { plan, exercises } = found;

  const chainIds = getChainIds(planId);
  const active = sessionInProgress();
  const session =
    active !== null && active.planId === planId ? getSessionWithSets(active.id) : null;

  const trackingExercises = exercises.map((exercise): TrackingExercise => {
    const recordedExercise = session?.exercises.find((entry) => entry.wk_ex_id === exercise.id);
    const seeds = lastWeightsBySet(chainIds, exercise.exercise_id);

    const sets = Array.from({ length: exercise.sets }, (_, i): TrackingSet => {
      const setIdx = i + 1;
      const recorded = recordedExercise?.sets.find((entry) => entry.set_idx === setIdx);
      const seed = seeds.get(setIdx);
      const range = sliderRange(seed ?? 0);
      return {
        setIdx,
        targetReps: exercise.reps,
        reps: recorded ? recorded.reps : exercise.reps,
        weight: recorded ? recorded.weight : (seed ?? 0),
        hasHistory: seed !== undefined,
        seed,
        sliderMin: range.min,
        sliderMax: range.max,
        restSecs: exercise.rest_secs,
        isLast: setIdx === exercise.sets,
      };
    });

    return {
      name: exercise.name,
      tips: exercise.tips,
      feedback: recordedExercise
        ? recordedExercise.feedback
        : lastFeedbackIn(chainIds, exercise.exercise_id),
      sets,
    };
  });

  return { plan: { id: plan.id, title: plan.title }, exercises: trackingExercises };
}

// ---------------------------------------------------------------------------
// Progress reads
// ---------------------------------------------------------------------------

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Completed sessions that started on local calendar day `date` (`YYYY-MM-DD`,
 * device timezone), oldest first, as day-screen summaries. A session in
 * progress is left out until it is completed. Sessions of archived plans are
 * included (that is how they stay reachable). Throws on a malformed date; a
 * day that does not exist (e.g. 2026-02-31) has no sessions.
 */
export function getDaySessions(date: string): SessionSummary[] {
  if (!DATE_PATTERN.test(date)) {
    throw new Error(`Expected a date as YYYY-MM-DD, got "${date}"`);
  }
  const [year, month, day] = date.split("-").map(Number);
  const range = localDayRange(year, month, day);
  if (!range) return [];
  const rows = all<{ id: number; started_at: string; ended_at: string | null; title: string }>(
    `SELECT s.id, s.started_at, s.ended_at, p.title
     FROM Session s
     JOIN WorkoutPlan p ON p.id = s.workout_id
     WHERE s.started_at >= ? AND s.started_at < ?
       AND s.ended_at IS NOT NULL
     ORDER BY s.started_at ASC, s.id ASC`,
    [range.start, range.end],
  );
  return rows.map((row): SessionSummary => ({
    id: row.id,
    workoutTitle: row.title,
    startedAt: row.started_at,
    durationSeconds: sessionDurationSeconds(row) ?? undefined,
  }));
}

/**
 * The distinct local days (`YYYY-MM-DD`, ascending, device timezone) of
 * calendar month `month` (1-12) of `year` on which at least one completed
 * session started: the days the progress calendar highlights. A session in
 * progress does not count. Throws on an invalid year or month.
 */
export function getSessionDays(year: number, month: number): string[] {
  if (!Number.isInteger(year) || year < 0 || year > 9999) {
    throw new Error(`Invalid year: ${year}`);
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error(`Invalid month: ${month} (expected 1-12)`);
  }
  const range = localMonthRange(year, month);
  const rows = all<{ started_at: string }>(
    `SELECT started_at
     FROM Session
     WHERE started_at >= ? AND started_at < ?
       AND ended_at IS NOT NULL`,
    [range.start, range.end],
  );
  return [...new Set(rows.map((row) => localDateKey(row.started_at)))].sort();
}

/**
 * Replay of a session: the title of the plan version it was tracked on and,
 * per exercise in plan order, its feedback and its sets (in set order) exactly
 * as stored. Null when the session does not exist.
 */
export function getSessionReplay(sessionId: number): SessionReplay | null {
  const found = getSessionWithSets(sessionId);
  if (!found) return null;
  const plan = getRow("WorkoutPlan", found.session.workout_id);
  if (!plan) throw new Error(`Session ${sessionId} belongs to missing plan ${found.session.workout_id}`);

  return {
    planId: plan.id,
    workoutTitle: plan.title,
    exercises: found.exercises.map((exercise) => ({
      exerciseId: exercise.exercise_id,
      name: exercise.name,
      feedback: exercise.feedback,
      sets: exercise.sets.map((set) => ({ setIdx: set.set_idx, reps: set.reps, weight: set.weight })),
    })),
  };
}
