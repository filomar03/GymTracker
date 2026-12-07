import { all, get, run, type Value } from "./client";
import type {
  PlanExerciseRow,
  PlanWithExercises,
  SessionSetRow,
  SessionWithSets,
  Tables,
} from "./types";

type Table = keyof Tables;
type Fields<T extends Table> = Omit<Tables[T], "id">;

// ---------------------------------------------------------------------------
// Generic row CRUD (table names come from the fixed `Tables` union)
// ---------------------------------------------------------------------------

/** Insert `row` into `table`; returns the new row id. */
export function insertRow<T extends Table>(table: T, row: Fields<T>): number {
  const columns = Object.keys(row);
  return run(
    `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`,
    Object.values(row) as Value[],
  );
}

export function getRow<T extends Table>(table: T, id: number): Tables[T] | null {
  return get<Tables[T]>(`SELECT * FROM ${table} WHERE id = ?`, [id]);
}

/** Update the columns of `patch` that are not undefined; a no-op when there are none. */
export function updateRow<T extends Table>(table: T, id: number, patch: Partial<Fields<T>>): void {
  const entries = Object.entries(patch).filter(([, value]) => value !== undefined);
  if (entries.length === 0) return;
  run(`UPDATE ${table} SET ${entries.map(([column]) => `${column} = ?`).join(", ")} WHERE id = ?`, [
    ...entries.map(([, value]) => value as Value),
    id,
  ]);
}

export function deleteRow(table: Table, id: number): void {
  run(`DELETE FROM ${table} WHERE id = ?`, [id]);
}

// ---------------------------------------------------------------------------
// Join reads (raw data only; no domain logic)
// ---------------------------------------------------------------------------

/** Plan + its WorkoutExercise rows joined with Exercise, in position order. */
export function getPlanWithExercises(workoutId: number): PlanWithExercises | null {
  const plan = getRow("WorkoutPlan", workoutId);
  if (!plan) return null;
  const exercises = all<PlanExerciseRow>(
    `SELECT we.*, e.name, e.tips, e.slider_step
     FROM WorkoutExercise we
     JOIN Exercise e ON e.id = we.exercise_id
     WHERE we.workout_id = ?
     ORDER BY we.position ASC`,
    [workoutId],
  );
  return { plan, exercises };
}

/** Session + its SessionExercise rows (joined with WorkoutExercise + Exercise)
 *  and each exercise's SessionSet rows, in set_idx order. */
export function getSessionWithSets(sessionId: number): SessionWithSets | null {
  const session = getRow("Session", sessionId);
  if (!session) return null;
  const rows = all<Omit<SessionWithSets["exercises"][number], "sets">>(
    `SELECT se.*, we.exercise_id, we.sets AS plan_sets, we.reps AS plan_reps, we.rir, we.rest_secs, e.name
     FROM SessionExercise se
     JOIN WorkoutExercise we ON we.id = se.wk_ex_id
     JOIN Exercise e ON e.id = we.exercise_id
     WHERE se.session_id = ?
     ORDER BY we.position ASC`,
    [sessionId],
  );
  const exercises = rows.map((row) => ({
    ...row,
    sets: all<SessionSetRow>("SELECT * FROM SessionSet WHERE sess_ex_id = ? ORDER BY set_idx ASC", [
      row.id,
    ]),
  }));
  return { session, exercises };
}
