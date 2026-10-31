/**
 * Fixture builders (design D7). History goes through the real
 * start → record → complete path at chosen instants; rows are never inserted
 * by hand, so seeds and feedback come out exactly as in the app.
 */
import { sql } from "./db";
import { at } from "./time";

import { completeSession, setFeedback, startSession, updateSet } from "@/services/tracking";
import type { ExerciseBlock, PlanInput } from "@/services/types";
import { createPlan, modifyPlan } from "@/services/workout";

/** An exercise block: 3 × 8, 90 s of rest, unless overridden. */
export function ex(name: string, overrides: Partial<ExerciseBlock> = {}): ExerciseBlock {
  return { name, sets: 3, reps: 8, restSecs: 90, ...overrides };
}

export function planInput(overrides: Partial<PlanInput> = {}): PlanInput {
  return { title: "Push", exercises: [ex("Bench press"), ex("Squat")], ...overrides };
}

/**
 * A chain of `versions` plans, each a modify-as-clone of the one before (the
 * last exercise's reps change). Returns their ids, root first.
 */
export async function createChain(versions: number, input: PlanInput = planInput()): Promise<number[]> {
  const ids = [await createPlan(input)];
  for (let v = 1; v < versions; v++) {
    const exercises = input.exercises.map((exercise, index) =>
      index === input.exercises.length - 1 ? { ...exercise, reps: exercise.reps + v } : exercise,
    );
    ids.push(await modifyPlan(ids[v - 1], { ...input, exercises }));
  }
  return ids;
}

export type TrackedSet = number | { reps?: number; weight?: number };

export interface TrackOptions {
  /** Start instant. */
  at: string;
  /** End instant; defaults to one hour after the start. `null` leaves it in progress. */
  end?: string | null;
  /** Per exercise in plan order, per set in set order: a weight, or `{ reps, weight }`. Unlisted sets keep their seed. */
  sets?: TrackedSet[][];
  /** Per exercise in plan order; `undefined` entries keep the prefill. */
  feedback?: (string | null | undefined)[];
}

/** Starts, records and completes a session at chosen instants. Returns its id. */
export async function trackSession(planId: number, options: TrackOptions): Promise<number> {
  at(options.at);
  const sessionId = await startSession(planId);
  for (const [e, sets] of (options.sets ?? []).entries()) {
    for (const [s, set] of sets.entries()) {
      await updateSet(sessionId, e + 1, s + 1, typeof set === "number" ? { weight: set } : set);
    }
  }
  for (const [e, feedback] of (options.feedback ?? []).entries()) {
    if (feedback !== undefined) await setFeedback(sessionId, e + 1, feedback);
  }
  if (options.end !== null) {
    at(options.end ?? new Date(Date.parse(options.at) + 3_600_000).toISOString());
    await completeSession(sessionId);
  }
  return sessionId;
}

/** The `Exercise` id of `name`. Throws when there is none. */
export function exerciseId(name: string): number {
  const [row] = sql<{ id: number }>("SELECT id FROM Exercise WHERE name = ? ORDER BY id LIMIT 1", [name]);
  if (!row) throw new Error(`No Exercise named ${name}`);
  return row.id;
}

/** Recorded sets of a session as `[position, set_idx, reps, weight]`, in plan and set order. */
export function sessionSets(sessionId: number): [number, number, number, number][] {
  return sql<{ position: number; set_idx: number; reps: number; weight: number }>(
    `SELECT we.position, ss.set_idx, ss.reps, ss.weight
     FROM SessionSet ss
     JOIN SessionExercise se ON se.id = ss.sess_ex_id
     JOIN WorkoutExercise we ON we.id = se.wk_ex_id
     WHERE se.session_id = ?
     ORDER BY we.position, ss.set_idx`,
    [sessionId],
  ).map((row) => [row.position, row.set_idx, row.reps, row.weight]);
}

/** Feedback of a session, in plan order. */
export function sessionFeedback(sessionId: number): (string | null)[] {
  return sql<{ feedback: string | null }>(
    `SELECT se.feedback
     FROM SessionExercise se
     JOIN WorkoutExercise we ON we.id = se.wk_ex_id
     WHERE se.session_id = ?
     ORDER BY we.position`,
    [sessionId],
  ).map((row) => row.feedback);
}
