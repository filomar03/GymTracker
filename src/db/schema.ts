/**
 * DDL for the full domain schema, matching db_schema exactly.
 * Uses CREATE ... IF NOT EXISTS so the migration is idempotent.
 */
export const SCHEMA = `
  CREATE TABLE IF NOT EXISTS WorkoutPlan (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    parent_id INTEGER REFERENCES WorkoutPlan(id),
    hidden INTEGER NOT NULL DEFAULT 0
  );
  -- Enforce the "two plans SHALL NOT share the same parent_id" invariant.
  CREATE UNIQUE INDEX IF NOT EXISTS idx_workoutplan_parent_id
    ON WorkoutPlan(parent_id);

  CREATE TABLE IF NOT EXISTS Exercise (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    tips TEXT,
    slider_step REAL NOT NULL DEFAULT 0.5
  );

  CREATE TABLE IF NOT EXISTS WorkoutExercise (
    id INTEGER PRIMARY KEY,
    exercise_id INTEGER NOT NULL REFERENCES Exercise(id),
    workout_id INTEGER NOT NULL REFERENCES WorkoutPlan(id),
    position INTEGER NOT NULL,
    sets INTEGER NOT NULL,
    reps INTEGER NOT NULL,
    rest_secs INTEGER NOT NULL,
    rir INTEGER NOT NULL DEFAULT 2,
    UNIQUE (workout_id, position)
  );

  CREATE TABLE IF NOT EXISTS Session (
    id INTEGER PRIMARY KEY,
    workout_id INTEGER NOT NULL REFERENCES WorkoutPlan(id),
    started_at TEXT NOT NULL,
    ended_at TEXT
  );

  CREATE TABLE IF NOT EXISTS SessionExercise (
    id INTEGER PRIMARY KEY,
    session_id INTEGER NOT NULL REFERENCES Session(id),
    wk_ex_id INTEGER NOT NULL REFERENCES WorkoutExercise(id),
    feedback TEXT
  );

  CREATE TABLE IF NOT EXISTS SessionSet (
    id INTEGER PRIMARY KEY,
    sess_ex_id INTEGER NOT NULL REFERENCES SessionExercise(id),
    set_idx INTEGER NOT NULL,
    reps INTEGER NOT NULL,
    weight REAL NOT NULL
  );
`;

/**
 * In-place upgrades for databases created by an older `SCHEMA`, which
 * `CREATE ... IF NOT EXISTS` leaves untouched. Each step checks the current
 * shape first, so running them again is a no-op.
 */
export const UPGRADES: { needed: string; sql: string }[] = [
  {
    // `Exercise.slider_step` (add-exercise-slider-step): existing rows get 0.5.
    needed: "SELECT COUNT(*) AS n FROM pragma_table_info('Exercise') WHERE name = 'slider_step'",
    sql: "ALTER TABLE Exercise ADD COLUMN slider_step REAL NOT NULL DEFAULT 0.5",
  },
  {
    // `WorkoutExercise.rir` (add-rir-target): existing plan exercises get 2.
    needed: "SELECT COUNT(*) AS n FROM pragma_table_info('WorkoutExercise') WHERE name = 'rir'",
    sql: "ALTER TABLE WorkoutExercise ADD COLUMN rir INTEGER NOT NULL DEFAULT 2",
  },
];
