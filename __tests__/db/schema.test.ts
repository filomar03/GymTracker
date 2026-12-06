import { getDb, upgradeSchema } from "@/db/client";
import { SCHEMA } from "@/db/schema";

import { snapshotDb, sql } from "../../test/db";
import { __resetDatabase } from "../../test/sqlite/expo-sqlite";
import { allowInconsistentDb } from "../../test/invariants";

/** One row in each table, ids 1, with a session that ended. */
function seedRows(): void {
  sql("INSERT INTO WorkoutPlan (id, title, parent_id, hidden) VALUES (1, 'Plan', NULL, 0)");
  sql("INSERT INTO Exercise (id, name, tips) VALUES (1, 'E', NULL)");
  sql("INSERT INTO WorkoutExercise (id, exercise_id, workout_id, position, sets, reps, rest_secs) VALUES (1, 1, 1, 1, 1, 8, 90)");
  sql("INSERT INTO Session (id, workout_id, started_at, ended_at) VALUES (1, 1, '2026-10-21T10:00:00.000Z', '2026-10-21T11:00:00.000Z')");
  sql("INSERT INTO SessionExercise (id, session_id, wk_ex_id, feedback) VALUES (1, 1, 1, NULL)");
  sql("INSERT INTO SessionSet (id, sess_ex_id, set_idx, reps, weight) VALUES (1, 1, 1, 8, 60)");
}

describe("schema", () => {
  test("DB-S01 R-INV-1: the unique parent_id index rejects a second child", () => {
    sql("INSERT INTO WorkoutPlan (id, title, parent_id, hidden) VALUES (1, 'root', NULL, 1), (2, 'child', 1, 0)");
    expect(() => sql("INSERT INTO WorkoutPlan (id, title, parent_id, hidden) VALUES (3, 'fork', 1, 0)")).toThrow(
      /UNIQUE constraint failed: WorkoutPlan.parent_id/,
    );
  });

  test("DB-S02: UNIQUE(workout_id, position) rejects a duplicate position", () => {
    seedRows();
    expect(() =>
      sql("INSERT INTO WorkoutExercise (exercise_id, workout_id, position, sets, reps, rest_secs) VALUES (1, 1, 1, 1, 8, 90)"),
    ).toThrow(/UNIQUE constraint failed: WorkoutExercise.workout_id, WorkoutExercise.position/);
  });

  const NOT_NULL: [string, string, string][] = [
    ["WorkoutPlan", "title", "INSERT INTO WorkoutPlan (title) VALUES (NULL)"],
    ["WorkoutPlan", "hidden", "INSERT INTO WorkoutPlan (title, hidden) VALUES ('x', NULL)"],
    ["Exercise", "name", "INSERT INTO Exercise (name) VALUES (NULL)"],
    ["Exercise", "slider_step", "INSERT INTO Exercise (name, slider_step) VALUES ('x', NULL)"],
    ["WorkoutExercise", "exercise_id", "INSERT INTO WorkoutExercise (exercise_id, workout_id, position, sets, reps, rest_secs) VALUES (NULL, 1, 2, 1, 8, 90)"],
    ["WorkoutExercise", "workout_id", "INSERT INTO WorkoutExercise (exercise_id, workout_id, position, sets, reps, rest_secs) VALUES (1, NULL, 2, 1, 8, 90)"],
    ["WorkoutExercise", "position", "INSERT INTO WorkoutExercise (exercise_id, workout_id, position, sets, reps, rest_secs) VALUES (1, 1, NULL, 1, 8, 90)"],
    ["WorkoutExercise", "sets", "INSERT INTO WorkoutExercise (exercise_id, workout_id, position, sets, reps, rest_secs) VALUES (1, 1, 2, NULL, 8, 90)"],
    ["WorkoutExercise", "reps", "INSERT INTO WorkoutExercise (exercise_id, workout_id, position, sets, reps, rest_secs) VALUES (1, 1, 2, 1, NULL, 90)"],
    ["WorkoutExercise", "rest_secs", "INSERT INTO WorkoutExercise (exercise_id, workout_id, position, sets, reps, rest_secs) VALUES (1, 1, 2, 1, 8, NULL)"],
    ["WorkoutExercise", "rir", "INSERT INTO WorkoutExercise (exercise_id, workout_id, position, sets, reps, rest_secs, rir) VALUES (1, 1, 2, 1, 8, 90, NULL)"],
    ["Session", "workout_id", "INSERT INTO Session (workout_id, started_at) VALUES (NULL, 'x')"],
    ["Session", "started_at", "INSERT INTO Session (workout_id, started_at) VALUES (1, NULL)"],
    ["SessionExercise", "session_id", "INSERT INTO SessionExercise (session_id, wk_ex_id) VALUES (NULL, 1)"],
    ["SessionExercise", "wk_ex_id", "INSERT INTO SessionExercise (session_id, wk_ex_id) VALUES (1, NULL)"],
    ["SessionSet", "sess_ex_id", "INSERT INTO SessionSet (sess_ex_id, set_idx, reps, weight) VALUES (NULL, 2, 8, 0)"],
    ["SessionSet", "set_idx", "INSERT INTO SessionSet (sess_ex_id, set_idx, reps, weight) VALUES (1, NULL, 8, 0)"],
    ["SessionSet", "reps", "INSERT INTO SessionSet (sess_ex_id, set_idx, reps, weight) VALUES (1, 2, NULL, 0)"],
    ["SessionSet", "weight", "INSERT INTO SessionSet (sess_ex_id, set_idx, reps, weight) VALUES (1, 2, 8, NULL)"],
  ];

  test.each(NOT_NULL)("DB-S03: %s.%s rejects NULL", (table, column, statement) => {
    seedRows();
    expect(() => sql(statement)).toThrow(`NOT NULL constraint failed: ${table}.${column}`);
  });

  test("DB-S04: foreign keys reject rows that reference missing rows", () => {
    seedRows();
    const statements = [
      "INSERT INTO WorkoutExercise (exercise_id, workout_id, position, sets, reps, rest_secs) VALUES (1, 999, 1, 1, 8, 90)",
      "INSERT INTO Session (workout_id, started_at) VALUES (999, 'x')",
      "INSERT INTO SessionSet (sess_ex_id, set_idx, reps, weight) VALUES (999, 1, 8, 0)",
    ];
    for (const statement of statements) expect(() => sql(statement)).toThrow(/FOREIGN KEY/);
  });

  test("DB-S05 R-SCOPE-2: running SCHEMA twice keeps existing data", () => {
    seedRows();
    const before = sql("SELECT * FROM SessionSet");
    getDb().execSync(`PRAGMA foreign_keys = ON; ${SCHEMA}`);
    expect(sql("SELECT * FROM SessionSet")).toEqual(before);
    expect(sql("SELECT id FROM WorkoutPlan")).toEqual([{ id: 1 }]);
  });

  test("DB-S06: several plans with parent_id NULL are allowed", () => {
    sql("INSERT INTO WorkoutPlan (title, parent_id, hidden) VALUES ('a', NULL, 0), ('b', NULL, 0), ('c', NULL, 0)");
    expect(sql("SELECT id FROM WorkoutPlan")).toHaveLength(3);
  });

  test("DB-S07: duplicate set_idx values are possible at the DB level", () => {
    allowInconsistentDb("set-indexes");
    seedRows();
    sql("INSERT INTO SessionSet (sess_ex_id, set_idx, reps, weight) VALUES (1, 1, 8, 61)");
    expect(sql("SELECT set_idx FROM SessionSet")).toEqual([{ set_idx: 1 }, { set_idx: 1 }]);
  });

  test("DB-S08 R-SCOPE-2 R-DB-EXERCISE R-DB-SLIDER-STEP: a database without Exercise.slider_step is upgraded in place, keeping its rows", () => {
    // The schema as it was before the column existed.
    const before = SCHEMA.replace(",\n    slider_step REAL NOT NULL DEFAULT 0.5", "");
    expect(before).not.toContain("slider_step");
    __resetDatabase(`PRAGMA foreign_keys = ON; ${before}`);
    seedRows();
    sql("INSERT INTO Exercise (id, name, tips) VALUES (2, 'F', 'tip')");
    const old = snapshotDb();

    upgradeSchema(getDb());
    upgradeSchema(getDb());

    const upgraded = snapshotDb();
    expect(upgraded.Exercise).toEqual(old.Exercise.map((row) => ({ ...row, slider_step: 0.5 })));
    expect({ ...upgraded, Exercise: [] }).toEqual({ ...old, Exercise: [] });
  });

  test("DB-S10 R-SCOPE-2 R-DB-RIR: a database without WorkoutExercise.rir is upgraded in place, every plan exercise reading 2, other rows unchanged", () => {
    // The schema as it was before the column existed.
    const before = SCHEMA.replace("\n    rir INTEGER NOT NULL DEFAULT 2,", "");
    expect(before).not.toContain("rir");
    __resetDatabase(`PRAGMA foreign_keys = ON; ${before}`);
    seedRows();
    sql("INSERT INTO WorkoutPlan (id, title, parent_id, hidden) VALUES (2, 'Other', NULL, 0)");
    sql("INSERT INTO WorkoutExercise (id, exercise_id, workout_id, position, sets, reps, rest_secs) VALUES (2, 1, 2, 1, 3, 10, 60)");
    const old = snapshotDb();

    upgradeSchema(getDb());
    const upgraded = snapshotDb();
    expect(upgraded.WorkoutExercise).toEqual(old.WorkoutExercise.map((row) => ({ ...row, rir: 2 })));
    expect({ ...upgraded, WorkoutExercise: [] }).toEqual({ ...old, WorkoutExercise: [] });
    // A second run is a no-op.
    upgradeSchema(getDb());
    expect(snapshotDb()).toEqual(upgraded);
  });

  test("DB-S11 R-DB-RIR: a fresh database has WorkoutExercise.rir, 2 by default, and the upgrade is a no-op on it", () => {
    seedRows();
    sql("INSERT INTO WorkoutPlan (id, title, parent_id, hidden) VALUES (2, 'Other', NULL, 0)");
    sql("INSERT INTO WorkoutExercise (exercise_id, workout_id, position, sets, reps, rest_secs, rir) VALUES (1, 2, 1, 1, 8, 90, 0)");
    expect(sql("SELECT workout_id, rir FROM WorkoutExercise ORDER BY workout_id")).toEqual([
      { workout_id: 1, rir: 2 },
      { workout_id: 2, rir: 0 },
    ]);
    const current = snapshotDb();
    upgradeSchema(getDb());
    expect(snapshotDb()).toEqual(current);
  });

  test("DB-S09 R-DB-EXERCISE R-DB-SLIDER-STEP: a fresh database has Exercise.slider_step, 0.5 by default", () => {
    sql("INSERT INTO Exercise (name) VALUES ('x')");
    sql("INSERT INTO Exercise (name, slider_step) VALUES ('y', 2.5)");
    expect(sql("SELECT name, slider_step FROM Exercise ORDER BY id")).toEqual([
      { name: "x", slider_step: 0.5 },
      { name: "y", slider_step: 2.5 },
    ]);
    // Already current: the upgrade changes nothing.
    const current = snapshotDb();
    upgradeSchema(getDb());
    expect(snapshotDb()).toEqual(current);
  });
});
