import { all, get, run } from "./client";
import {
  ExerciseRow,
  PlanWithExercises,
  SessionExerciseRow,
  SessionRow,
  SessionSetRow,
  SessionWithSets,
  WorkoutExerciseRow,
  WorkoutPlanRow,
} from "./types";

// ---------------------------------------------------------------------------
// WorkoutPlan
// ---------------------------------------------------------------------------
export function insertPlan(input: {
  title: string;
  parent_id: number | null;
  hidden?: number;
}): number {
  const { title, parent_id, hidden = 0 } = input;
  return run("INSERT INTO WorkoutPlan (title, parent_id, hidden) VALUES (?, ?, ?)", [
    title,
    parent_id,
    hidden,
  ]);
}

export function getPlan(id: number): WorkoutPlanRow | null {
  return get<WorkoutPlanRow>("SELECT * FROM WorkoutPlan WHERE id = ?", [id]);
}

export function updatePlan(
  id: number,
  patch: { title?: string; parent_id?: number | null; hidden?: number },
): void {
  const sets: string[] = [];
  const params: (string | number | null)[] = [];
  if (patch.title !== undefined) {
    sets.push("title = ?");
    params.push(patch.title);
  }
  if (patch.parent_id !== undefined) {
    sets.push("parent_id = ?");
    params.push(patch.parent_id);
  }
  if (patch.hidden !== undefined) {
    sets.push("hidden = ?");
    params.push(patch.hidden);
  }
  if (sets.length === 0) return;
  run(`UPDATE WorkoutPlan SET ${sets.join(", ")} WHERE id = ?`, [...params, id]);
}

export function deletePlan(id: number): void {
  run("DELETE FROM WorkoutPlan WHERE id = ?", [id]);
}

// ---------------------------------------------------------------------------
// Exercise
// ---------------------------------------------------------------------------
export function insertExercise(input: {
  name: string;
  tips?: string | null;
}): number {
  return run("INSERT INTO Exercise (name, tips) VALUES (?, ?)", [
    input.name,
    input.tips ?? null,
  ]);
}

export function getExercise(id: number): ExerciseRow | null {
  return get<ExerciseRow>("SELECT * FROM Exercise WHERE id = ?", [id]);
}

export function updateExercise(
  id: number,
  patch: { name?: string; tips?: string | null },
): void {
  const sets: string[] = [];
  const params: (string | number | null)[] = [];
  if (patch.name !== undefined) {
    sets.push("name = ?");
    params.push(patch.name);
  }
  if (patch.tips !== undefined) {
    sets.push("tips = ?");
    params.push(patch.tips);
  }
  if (sets.length === 0) return;
  run(`UPDATE Exercise SET ${sets.join(", ")} WHERE id = ?`, [...params, id]);
}

export function deleteExercise(id: number): void {
  run("DELETE FROM Exercise WHERE id = ?", [id]);
}

// ---------------------------------------------------------------------------
// WorkoutExercise
// ---------------------------------------------------------------------------
export function insertWorkoutExercise(input: {
  exercise_id: number;
  workout_id: number;
  position: number;
  sets: number;
  reps: number;
  rest_secs: number;
}): number {
  return run(
    "INSERT INTO WorkoutExercise (exercise_id, workout_id, position, sets, reps, rest_secs) VALUES (?, ?, ?, ?, ?, ?)",
    [
      input.exercise_id,
      input.workout_id,
      input.position,
      input.sets,
      input.reps,
      input.rest_secs,
    ],
  );
}

export function getWorkoutExercise(id: number): WorkoutExerciseRow | null {
  return get<WorkoutExerciseRow>("SELECT * FROM WorkoutExercise WHERE id = ?", [id]);
}

// NOT NEEDED, SINCE WORKOUT EXERCISE EDITS ARE NEVER INLINE
export function updateWorkoutExercise(
  id: number,
  patch: {
    exercise_id?: number;
    workout_id?: number;
    position?: number;
    sets?: number;
    reps?: number;
    rest_secs?: number;
  },
): void {
  const sets: string[] = [];
  const params: (string | number | null)[] = [];
  const cols = [
    "exercise_id",
    "workout_id",
    "position",
    "sets",
    "reps",
    "rest_secs",
  ] as const;
  for (const col of cols) {
    if (patch[col] !== undefined) {
      sets.push(`${col} = ?`);
      params.push(patch[col] as number);
    }
  }
  if (sets.length === 0) return;
  run(`UPDATE WorkoutExercise SET ${sets.join(", ")} WHERE id = ?`, [...params, id]);
}

export function deleteWorkoutExercise(id: number): void {
  run("DELETE FROM WorkoutExercise WHERE id = ?", [id]);
}

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------
export function insertSession(input: {
  workout_id: number;
  started_at: string;
  ended_at?: string | null;
}): number {
  return run("INSERT INTO Session (workout_id, started_at, ended_at) VALUES (?, ?, ?)", [
    input.workout_id,
    input.started_at,
    input.ended_at ?? null,
  ]);
}

export function getSession(id: number): SessionRow | null {
  return get<SessionRow>("SELECT * FROM Session WHERE id = ?", [id]);
}

export function updateSession(
  id: number,
  patch: { workout_id?: number; started_at?: string; ended_at?: string | null },
): void {
  const sets: string[] = [];
  const params: (string | number | null)[] = [];
  if (patch.workout_id !== undefined) {
    sets.push("workout_id = ?");
    params.push(patch.workout_id);
  }
  if (patch.started_at !== undefined) {
    sets.push("started_at = ?");
    params.push(patch.started_at);
  }
  if (patch.ended_at !== undefined) {
    sets.push("ended_at = ?");
    params.push(patch.ended_at);
  }
  if (sets.length === 0) return;
  run(`UPDATE Session SET ${sets.join(", ")} WHERE id = ?`, [...params, id]);
}

export function deleteSession(id: number): void {
  run("DELETE FROM Session WHERE id = ?", [id]);
}

// ---------------------------------------------------------------------------
// SessionExercise
// ---------------------------------------------------------------------------
export function insertSessionExercise(input: {
  session_id: number;
  wk_ex_id: number;
  feedback?: string | null;
}): number {
  return run(
    "INSERT INTO SessionExercise (session_id, wk_ex_id, feedback) VALUES (?, ?, ?)",
    [input.session_id, input.wk_ex_id, input.feedback ?? null],
  );
}

export function getSessionExercise(id: number): SessionExerciseRow | null {
  return get<SessionExerciseRow>("SELECT * FROM SessionExercise WHERE id = ?", [id]);
}

export function updateSessionExercise(
  id: number,
  patch: { session_id?: number; wk_ex_id?: number; feedback?: string | null },
): void {
  const sets: string[] = [];
  const params: (string | number | null)[] = [];
  if (patch.session_id !== undefined) {
    sets.push("session_id = ?");
    params.push(patch.session_id);
  }
  if (patch.wk_ex_id !== undefined) {
    sets.push("wk_ex_id = ?");
    params.push(patch.wk_ex_id);
  }
  if (patch.feedback !== undefined) {
    sets.push("feedback = ?");
    params.push(patch.feedback);
  }
  if (sets.length === 0) return;
  run(`UPDATE SessionExercise SET ${sets.join(", ")} WHERE id = ?`, [
    ...params,
    id,
  ]);
}

export function deleteSessionExercise(id: number): void {
  run("DELETE FROM SessionExercise WHERE id = ?", [id]);
}

// ---------------------------------------------------------------------------
// SessionSet
// ---------------------------------------------------------------------------
export function insertSessionSet(input: {
  sess_ex_id: number;
  set_idx: number;
  reps: number;
  weight: number;
}): number {
  return run(
    "INSERT INTO SessionSet (sess_ex_id, set_idx, reps, weight) VALUES (?, ?, ?, ?)",
    [input.sess_ex_id, input.set_idx, input.reps, input.weight],
  );
}

export function getSessionSet(id: number): SessionSetRow | null {
  return get<SessionSetRow>("SELECT * FROM SessionSet WHERE id = ?", [id]);
}

export function updateSessionSet(
  id: number,
  patch: { sess_ex_id?: number; set_idx?: number; reps?: number; weight?: number },
): void {
  const sets: string[] = [];
  const params: (string | number | null)[] = [];
  const cols = ["sess_ex_id", "set_idx", "reps", "weight"] as const;
  for (const col of cols) {
    if (patch[col] !== undefined) {
      sets.push(`${col} = ?`);
      params.push(patch[col] as number);
    }
  }
  if (sets.length === 0) return;
  run(`UPDATE SessionSet SET ${sets.join(", ")} WHERE id = ?`, [...params, id]);
}

export function deleteSessionSet(id: number): void {
  run("DELETE FROM SessionSet WHERE id = ?", [id]);
}

// ---------------------------------------------------------------------------
// Join reads (raw data only; no domain logic)
// ---------------------------------------------------------------------------

/** Plan + its WorkoutExercise rows joined with Exercise, in position order. */
export function getPlanWithExercises(workoutId: number): PlanWithExercises | null {
  const plan = getPlan(workoutId);
  if (!plan) return null;
  const rows = all<
    WorkoutExerciseRow & { name: string; tips: string | null }
  >(
    `SELECT we.id, we.exercise_id, we.workout_id, we.position, we.sets, we.reps, we.rest_secs,
            e.name, e.tips
     FROM WorkoutExercise we
     JOIN Exercise e ON e.id = we.exercise_id
     WHERE we.workout_id = ?
     ORDER BY we.position ASC`,
    [workoutId],
  );
  return { plan, exercises: rows };
}

/** Session + its SessionExercise rows (joined with WorkoutExercise + Exercise)
 *  and each exercise's SessionSet rows, in set_idx order. */
export function getSessionWithSets(sessionId: number): SessionWithSets | null {
  const session = getSession(sessionId);
  if (!session) return null;

  const exRows = all<
    SessionExerciseRow & {
      wk_ex_position: number;
      name: string;
    }
  >(
    `SELECT se.id, se.session_id, se.wk_ex_id, se.feedback,
            we.position AS wk_ex_position,
            e.name
     FROM SessionExercise se
     JOIN WorkoutExercise we ON we.id = se.wk_ex_id
     JOIN Exercise e ON e.id = we.exercise_id
     WHERE se.session_id = ?
     ORDER BY we.position ASC`,
    [sessionId],
  );

  const exercises = exRows.map((row) => {
    const { wk_ex_position, name, ...rest } = row;
    const sets = all<SessionSetRow>(
      "SELECT * FROM SessionSet WHERE sess_ex_id = ? ORDER BY set_idx ASC",
      [row.id],
    );
    return { ...rest, wk_ex_position, name, sets };
  });

  return { session, exercises };
}
