/**
 * Typed row shapes mirroring the db_schema tables exactly.
 * Nullable columns are typed as `T | null`.
 */

export interface WorkoutPlanRow {
  id: number;
  title: string;
  parent_id: number | null;
  hidden: number; // stored as 0/1; treat as boolean at the call site
}

export interface ExerciseRow {
  id: number;
  name: string;
  tips: string | null;
  /** Granularity of the exercise's weight slider, in weight units (> 0). */
  slider_step: number;
}

export interface WorkoutExerciseRow {
  id: number;
  exercise_id: number;
  workout_id: number;
  position: number;
  sets: number;
  reps: number;
  rest_secs: number;
  /** RIR (reps in reserve) target of this plan version's exercise, an integer 0..5 (R-DB-RIR). */
  rir: number;
}

export interface SessionRow {
  id: number;
  workout_id: number;
  started_at: string; // ISO-8601 text
  ended_at: string | null; // ISO-8601 text
}

export interface SessionExerciseRow {
  id: number;
  session_id: number;
  wk_ex_id: number;
  feedback: string | null;
}

export interface SessionSetRow {
  id: number;
  sess_ex_id: number;
  set_idx: number;
  reps: number;
  weight: number;
}

/** Row type of every table, by table name. */
export interface Tables {
  WorkoutPlan: WorkoutPlanRow;
  Exercise: ExerciseRow;
  WorkoutExercise: WorkoutExerciseRow;
  Session: SessionRow;
  SessionExercise: SessionExerciseRow;
  SessionSet: SessionSetRow;
}

/** A plan exercise joined with its Exercise row. */
export type PlanExerciseRow = WorkoutExerciseRow & Pick<ExerciseRow, "name" | "tips" | "slider_step">;

/** A plan joined with its exercises, in position order. */
export interface PlanWithExercises {
  plan: WorkoutPlanRow;
  exercises: PlanExerciseRow[];
}

/** A session joined with its exercises (in plan order) and their sets. */
export interface SessionWithSets {
  session: SessionRow;
  exercises: (SessionExerciseRow &
    Pick<WorkoutExerciseRow, "exercise_id" | "rir" | "rest_secs"> &
    Pick<ExerciseRow, "name"> & {
      /** The plan row's `sets` and `reps`, renamed: `sets` holds the recorded sets. */
      plan_sets: number;
      plan_reps: number;
      sets: SessionSetRow[];
    })[];
}
