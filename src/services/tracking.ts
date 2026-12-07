/**
 * TrackingService: sessions and history (SPEC §4.2, `session-tracking`
 * capability).
 *
 * Owns the session lifecycle (start / record / complete / delete), the single
 * in-progress session rule, tracking state seeded from chain history, and the
 * progress reads. Returns screen-ready view models; screens never query.
 * Chain-scoped history reads live in `./history`.
 *
 * Conventions (design.md decisions 4 and 7):
 * - Timestamps are stored as UTC ISO-8601 text from `new Date().toISOString()`
 *   (fixed width, so comparing the text compares the instants) and leave the
 *   service unchanged. A session's day is the local calendar day (device
 *   timezone) of its `started_at`, never the UTC date in the text.
 * - A `SessionSet` row exists only once its set was performed: the screen
 *   records it (`recordSet`) when the set's rest timer is consumed, strictly in
 *   order, and completing a session fills the sets still missing with 0 reps.
 *   The last stored set of an exercise can be un-recorded (`unrecordSet`)
 *   while the session is in progress, and then stored again.
 *   0 is a recorded weight like any other and counts as history. Weights are
 *   stored rounded to 3 decimals.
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
import type { PlanExerciseRow, SessionSetRow, SessionWithSets } from "@/db/types";
import { localDateKey, localDayRange, localMonthRange } from "@/utils/date";
import { sliderRange } from "@/utils/slider";
import { chainColorSlots, getChainIds, sessionDurationSeconds } from "./chain";
import { lastFeedbackIn, lastWeightsBySet } from "./history";
import type {
  CalendarDay,
  InProgressSession,
  ReplayChanges,
  SessionReplay,
  SessionSummary,
  TrackingExercise,
  TrackingSet,
  TrackingState,
} from "./types";
import { runDeferredHardDelete } from "./workout";

// Compatibility re-exports: callers and tests keep importing these from here.
export {
  getExerciseHistory,
  getLatestExerciseSessionStart,
  hasExerciseHistory,
  lastFeedbackForExercise,
  lastWeightForSet,
} from "./history";
export { sliderRange };

// ---------------------------------------------------------------------------
// Weights
// ---------------------------------------------------------------------------

/**
 * `weight` rounded to the 3 decimals that are stored. A weight so large that
 * scaling it overflows (about 1.8e305 and up) has no decimals left to round,
 * so it is returned as it is rather than turning into Infinity.
 */
function roundWeight(weight: number): number {
  const scaled = weight * 1000;
  return Number.isFinite(scaled) ? Math.round(scaled) / 1000 : weight;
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

/**
 * Whether the in-progress session tracks `planId`'s chain: true when a session
 * is in progress and its plan is any version of that chain (so a clone made by
 * a mid-session edit counts too). False with no session, for another plan, or
 * for a plan that does not exist.
 */
export function isTrackingPlan(planId: number): boolean {
  const inProgress = sessionInProgress();
  return inProgress !== null && getChainIds(planId).includes(inProgress.planId);
}

// ---------------------------------------------------------------------------
// Session lifecycle
// ---------------------------------------------------------------------------

/**
 * Start tracking an active plan and return the new session id.
 *
 * The session mirrors the plan: one SessionExercise per plan exercise in
 * position order, and no SessionSet: sets are written as they are performed
 * (`recordSet`) or when the session is completed. Each SessionExercise starts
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
      insertRow("SessionExercise", {
        session_id: sessionId,
        wk_ex_id: exercise.id,
        feedback: lastFeedbackIn(chainIds, exercise.exercise_id),
      });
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

/** A session's exercises in plan order, with their set count and stored set indexes. */
interface SessionExerciseSets {
  sessionExerciseId: number;
  exerciseId: number;
  sets: number;
  stored: Set<number>;
}

function sessionExerciseSets(sessionId: number): SessionExerciseSets[] {
  const exercises = all<{ id: number; exercise_id: number; sets: number }>(
    `SELECT se.id, we.exercise_id, we.sets
     FROM SessionExercise se
     JOIN WorkoutExercise we ON we.id = se.wk_ex_id
     WHERE se.session_id = ?
     ORDER BY we.position ASC, se.id ASC`,
    [sessionId],
  );
  return exercises.map((exercise) => ({
    sessionExerciseId: exercise.id,
    exerciseId: exercise.exercise_id,
    sets: exercise.sets,
    stored: new Set(
      all<{ set_idx: number }>("SELECT set_idx FROM SessionSet WHERE sess_ex_id = ?", [exercise.id]).map(
        (row) => row.set_idx,
      ),
    ),
  }));
}

/**
 * The exercise at `position` (1-based) of in-progress session `sessionId`,
 * with its stored set indexes. Throws on an unknown or completed session, an
 * unknown exercise, or a `setIdx` outside the exercise's set count.
 */
function inProgressExercise(sessionId: number, position: number, setIdx: number): SessionExerciseSets {
  const session = getRow("Session", sessionId);
  if (!session) throw new Error(`Session ${sessionId} does not exist`);
  if (session.ended_at !== null) throw new Error(`Session ${sessionId} is already completed`);
  const exercises = sessionExerciseSets(sessionId);
  const exercise = Number.isInteger(position) ? exercises[position - 1] : undefined;
  if (!exercise) throw new Error(`Session ${sessionId} has no exercise at position ${position}`);
  if (!Number.isInteger(setIdx) || setIdx < 1 || setIdx > exercise.sets) {
    throw new Error(`Exercise ${position} has no set ${setIdx} (it has ${exercise.sets})`);
  }
  return exercise;
}

/** Throws unless `reps` is a whole number ≥ 0 and `weight` a finite number ≥ 0. */
function checkSetValues(reps: number | undefined, weight: number | undefined): void {
  if (reps !== undefined && (!Number.isInteger(reps) || reps < 0)) {
    throw new Error(`Reps must be a whole number of 0 or more, got ${reps}`);
  }
  if (weight !== undefined && (!Number.isFinite(weight) || weight < 0)) {
    throw new Error(`Weight must be 0 or more, got ${weight}`);
  }
}

/**
 * Store the next performed set of an in-progress session: set `setIdx`
 * (1-based) of the exercise at `position` (1-based, plan order), with `reps`
 * and `weight` (stored rounded to 3 decimals). Sets are stored strictly in
 * order within their exercise: every earlier set of the exercise must already
 * be stored; other exercises do not matter, so they can be interleaved. Throws, writing nothing, on an unknown or
 * completed session, an unknown exercise, an index outside the exercise's set
 * count, a set already stored, a gap, or an invalid value.
 */
export function recordSet(
  sessionId: number,
  position: number,
  setIdx: number,
  reps: number,
  weight: number,
): void {
  checkSetValues(reps, weight);
  transaction(() => {
    const exercise = inProgressExercise(sessionId, position, setIdx);
    if (exercise.stored.has(setIdx)) {
      throw new Error(`Set ${setIdx} of exercise ${position} is already stored`);
    }
    for (let earlier = 1; earlier < setIdx; earlier++) {
      if (!exercise.stored.has(earlier)) {
        throw new Error(`Set ${earlier} of exercise ${position} must be stored before set ${setIdx}`);
      }
    }
    insertRow("SessionSet", {
      sess_ex_id: exercise.sessionExerciseId,
      set_idx: setIdx,
      reps,
      weight: roundWeight(weight),
    });
  });
}

/**
 * Un-record set `setIdx` (1-based) of the exercise at `position` (1-based)
 * of an in-progress session: its `SessionSet` row is deleted, so it can be
 * stored again. Only the exercise's highest stored set qualifies, so storage
 * stays gap-free (R-SES-RECORD). Throws, writing nothing, on an unknown or
 * completed session, an unknown exercise, an index outside the exercise's set
 * count, a set not stored, or a set with a later stored set.
 */
export function unrecordSet(sessionId: number, position: number, setIdx: number): void {
  transaction(() => {
    const exercise = inProgressExercise(sessionId, position, setIdx);
    if (!exercise.stored.has(setIdx)) {
      throw new Error(`Set ${setIdx} of exercise ${position} is not stored`);
    }
    if ([...exercise.stored].some((idx) => idx > setIdx)) {
      throw new Error(`Set ${setIdx} of exercise ${position} is not its last stored set`);
    }
    run("DELETE FROM SessionSet WHERE sess_ex_id = ? AND set_idx = ?", [exercise.sessionExerciseId, setIdx]);
  });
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
  checkSetValues(patch.reps, patch.weight);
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

/** Whether `value` is an instant in the one form stored: `toISOString()`'s. */
function isStoredInstant(value: string): boolean {
  const time = Date.parse(value);
  return !Number.isNaN(time) && new Date(time).toISOString() === value;
}

/**
 * Rewrite the start and/or end of a completed session, or the start alone of
 * the session in progress (only completing ends a session, so its end stays
 * NULL); a date left out keeps its stored value and is what the given one is
 * checked against. Moving the start moves the session to the local day of the
 * new start in every read, as they all group on `started_at`. Throws, writing
 * nothing, on an unknown session, an end for the session in progress, an
 * instant not in the stored form (fixed-width UTC, which the range queries
 * compare as text), an end before the start, an end after the current time,
 * or a start of the session in progress after the current time.
 */
export function setSessionDates(
  sessionId: number,
  dates: { startedAt?: string; endedAt?: string },
): void {
  const session = getRow("Session", sessionId);
  if (!session) throw new Error(`Session ${sessionId} does not exist`);
  if (session.ended_at === null && dates.endedAt !== undefined) {
    throw new Error(`Cannot set the end of session ${sessionId}: it is still in progress`);
  }
  for (const value of [dates.startedAt, dates.endedAt]) {
    if (value !== undefined && !isStoredInstant(value)) {
      throw new Error(`Expected a UTC ISO-8601 instant, got "${value}"`);
    }
  }
  if (session.ended_at === null) {
    if (dates.startedAt === undefined) return;
    if (Date.parse(dates.startedAt) > Date.now()) throw new Error("A session cannot start in the future");
    updateRow("Session", sessionId, { started_at: dates.startedAt });
    return;
  }
  const end = Date.parse(dates.endedAt ?? session.ended_at);
  if (end < Date.parse(dates.startedAt ?? session.started_at)) {
    throw new Error("A session cannot end before it started");
  }
  if (end > Date.now()) throw new Error("A session cannot end in the future");
  updateRow("Session", sessionId, { started_at: dates.startedAt, ended_at: dates.endedAt });
}

/**
 * Apply a replay edit to a session: its dates, validated before anything else
 * is written, then every changed set and every changed feedback. Throws on the
 * first error; what was written before it stays.
 */
export function applyReplayChanges(sessionId: number, changes: ReplayChanges): void {
  if (changes.startedAt !== undefined || changes.endedAt !== undefined) {
    setSessionDates(sessionId, { startedAt: changes.startedAt, endedAt: changes.endedAt });
  }
  for (const c of changes.sets) {
    updateSet(sessionId, c.exercise + 1, c.setIdx, { reps: c.reps, weight: c.weight });
  }
  for (const f of changes.feedback) setFeedback(sessionId, f.exercise + 1, f.text);
}

// ---------------------------------------------------------------------------
// Completion and deletion
// ---------------------------------------------------------------------------

/**
 * Per exercise in plan order, per set in set order (both 0-based), the weight
 * a set not yet stored is completed with; a missing entry falls back to the
 * set's seed.
 */
export type CompletionWeights = (number | undefined)[][];

/**
 * Complete a session: every set not yet stored is stored, in order, with 0
 * reps ("not performed") and the weight given for it in `weights`, else its
 * history seed, else 0; then `ended_at` is set to now, or to the start when
 * the clock has moved back before it (a session never ends before it
 * starts). One transaction.
 * Completing a session that is already completed changes nothing and keeps
 * its original end time. Throws, writing nothing, when the session does not
 * exist or a given weight is not a finite number ≥ 0.
 *
 * Whether to ask the user for confirmation first (sets not stored) is up to
 * the caller. Feedback is left exactly as recorded, so a prefilled value the
 * user never touched is kept.
 */
export function completeSession(sessionId: number, weights?: CompletionWeights): void {
  for (const row of weights ?? []) for (const weight of row) checkSetValues(undefined, weight);
  transaction(() => {
    const session = getRow("Session", sessionId);
    if (!session) throw new Error(`Session ${sessionId} does not exist`);
    if (session.ended_at !== null) return;
    const chainIds = getChainIds(session.workout_id);
    sessionExerciseSets(sessionId).forEach((exercise, e) => {
      const seeds = lastWeightsBySet(chainIds, exercise.exerciseId);
      for (let setIdx = 1; setIdx <= exercise.sets; setIdx++) {
        if (exercise.stored.has(setIdx)) continue;
        insertRow("SessionSet", {
          sess_ex_id: exercise.sessionExerciseId,
          set_idx: setIdx,
          reps: 0,
          weight: roundWeight(weights?.[e]?.[setIdx - 1] ?? seeds.get(setIdx) ?? 0),
        });
      }
    });
    // A clock moved back since the start must not store an end before it.
    const now = new Date().toISOString();
    updateRow("Session", sessionId, { ended_at: now < session.started_at ? session.started_at : now });
  });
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

/** One set's tracking state: what the session recorded, over the history seed. */
function buildTrackingSet(
  exercise: PlanExerciseRow,
  setIdx: number,
  seed: number | undefined,
  recorded: SessionSetRow | undefined,
): TrackingSet {
  const range = sliderRange(seed ?? 0, exercise.slider_step);
  return {
    setIdx,
    targetReps: exercise.reps,
    targetRir: exercise.rir,
    reps: recorded ? recorded.reps : exercise.reps,
    weight: recorded ? recorded.weight : (seed ?? 0),
    stored: recorded !== undefined,
    hasHistory: seed !== undefined,
    seed,
    sliderMin: range.min,
    sliderMax: range.max,
    sliderStep: range.step,
    restSecs: exercise.rest_secs,
    isLast: setIdx === exercise.sets,
  };
}

/** One exercise's tracking state; `recorded` is its entry in the session on screen, if any. */
function buildTrackingExercise(
  exercise: PlanExerciseRow,
  chainIds: number[],
  recorded: SessionWithSets["exercises"][number] | undefined,
): TrackingExercise {
  const seeds = lastWeightsBySet(chainIds, exercise.exercise_id);
  return {
    name: exercise.name,
    tips: exercise.tips,
    sliderStep: exercise.slider_step,
    feedback: recorded ? recorded.feedback : lastFeedbackIn(chainIds, exercise.exercise_id),
    sets: Array.from({ length: exercise.sets }, (_, i) =>
      buildTrackingSet(
        exercise,
        i + 1,
        seeds.get(i + 1),
        recorded?.sets.find((entry) => entry.set_idx === i + 1),
      ),
    ),
  };
}

/**
 * Ready-to-render tracking screen state for a plan, or null when the plan does
 * not exist.
 *
 * Per set: the target reps and the current reps (the target until recorded),
 * the weight (what the session holds, else the history seed, else 0),
 * `hasHistory`, the seed (when there is history), the slider bounds and step
 * (`sliderRange(seed ?? 0, exercise slider step)`), and the rest-timer data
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

  const trackingExercises = exercises.map((exercise) =>
    buildTrackingExercise(
      exercise,
      chainIds,
      session?.exercises.find((entry) => entry.wk_ex_id === exercise.id),
    ),
  );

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

/** The UTC bounds of local month `month` (1-12) of `year`; throws on an invalid year or month. */
function validMonthRange(year: number, month: number) {
  if (!Number.isInteger(year) || year < 0 || year > 9999) {
    throw new Error(`Invalid year: ${year}`);
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error(`Invalid month: ${month} (expected 1-12)`);
  }
  return localMonthRange(year, month);
}

/**
 * The distinct local days (`YYYY-MM-DD`, ascending, device timezone) of
 * calendar month `month` (1-12) of `year` on which at least one completed
 * session started: the days the progress calendar highlights. A session in
 * progress does not count. Throws on an invalid year or month.
 */
export function getSessionDays(year: number, month: number): string[] {
  const range = validMonthRange(year, month);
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
 * The local days of calendar month `month` (1-12) of `year` on which at least
 * one completed session started, ascending, each with its number of such
 * sessions and, when it has exactly one, that session's chain colour slot
 * (R-PLAN-COLOR). A session in progress does not count. Throws on an invalid
 * year or month, as {@link getSessionDays}.
 */
export function getCalendarDays(year: number, month: number): CalendarDay[] {
  const range = validMonthRange(year, month);
  const rows = all<{ started_at: string; workout_id: number }>(
    `SELECT started_at, workout_id
     FROM Session
     WHERE started_at >= ? AND started_at < ?
       AND ended_at IS NOT NULL`,
    [range.start, range.end],
  );
  // Days are local, so they are grouped here, not in SQL.
  const byDay = new Map<string, number[]>();
  for (const row of rows) {
    const day = localDateKey(row.started_at);
    byDay.set(day, [...(byDay.get(day) ?? []), row.workout_id]);
  }
  const slots = chainColorSlots();
  return [...byDay.keys()].sort().map((date): CalendarDay => {
    const plans = byDay.get(date)!;
    const slot = plans.length === 1 ? slots.get(plans[0]) : undefined;
    return { date, sessions: plans.length, ...(slot !== undefined && { colorSlot: slot }) };
  });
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
    startedAt: found.session.started_at,
    endedAt: found.session.ended_at,
    exercises: found.exercises.map((exercise) => ({
      exerciseId: exercise.exercise_id,
      name: exercise.name,
      settings: { sets: exercise.plan_sets, reps: exercise.plan_reps, rir: exercise.rir, restSecs: exercise.rest_secs },
      feedback: exercise.feedback,
      sets: exercise.sets.map((set) => ({ setIdx: set.set_idx, reps: set.reps, weight: set.weight })),
    })),
  };
}
