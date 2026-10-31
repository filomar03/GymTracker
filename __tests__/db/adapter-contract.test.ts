import { openDatabaseSync } from "expo-sqlite";

import { allowNaNBind, assertNoUnexpectedNaNBind, resetNaNBinds, sql } from "../../test/db";

const db = () => openDatabaseSync("test.db");

const insertPlan = (title = "Plan") =>
  db().runSync("INSERT INTO WorkoutPlan (title, parent_id, hidden) VALUES (?, NULL, 0)", [title]);

describe("adapter contract", () => {
  test("DB-A01: runSync on an INSERT returns the new rowid", async () => {
    expect((await insertPlan()).lastInsertRowId).toBe(1);
    expect((await insertPlan()).lastInsertRowId).toBe(2);
  });

  test("DB-A02: runSync on an UPDATE or DELETE returns the connection's previous insert rowid, not 0", async () => {
    await insertPlan();
    await insertPlan();
    expect((await db().runSync("UPDATE WorkoutPlan SET title = ? WHERE id = 1", ["New"])).lastInsertRowId).toBe(2);
    expect((await db().runSync("DELETE FROM WorkoutPlan WHERE id = 1", [])).lastInsertRowId).toBe(2);
  });

  test("DB-A03: getFirstSync returns null when no row matches", async () => {
    expect(await db().getFirstSync("SELECT * FROM WorkoutPlan WHERE id = ?", [1])).toBeNull();
  });

  test("DB-A04: rows come back as plain objects", async () => {
    await insertPlan();
    const first = await db().getFirstSync<object>("SELECT * FROM WorkoutPlan", []);
    const [row] = await db().getAllSync<object>("SELECT * FROM WorkoutPlan", []);
    expect(Object.getPrototypeOf(first)).toBe(Object.prototype);
    expect(Object.getPrototypeOf(row)).toBe(Object.prototype);
    expect(row).toEqual({ id: 1, title: "Plan", parent_id: null, hidden: 0 });
  });

  test("DB-A05: a REAL column round-trips 62.123 exactly, and an INTEGER column returns a JS number", async () => {
    await insertPlan();
    await db().runSync("INSERT INTO Exercise (name, tips) VALUES ('E', NULL)", []);
    await db().runSync(
      "INSERT INTO WorkoutExercise (exercise_id, workout_id, position, sets, reps, rest_secs) VALUES (1, 1, 1, 1, 8, 90)",
      [],
    );
    await db().runSync("INSERT INTO Session (workout_id, started_at) VALUES (1, 'x')", []);
    await db().runSync("INSERT INTO SessionExercise (session_id, wk_ex_id) VALUES (1, 1)", []);
    await db().runSync("INSERT INTO SessionSet (sess_ex_id, set_idx, reps, weight) VALUES (1, 1, ?, ?)", [8, 62.123]);
    const row = await db().getFirstSync<{ reps: number; weight: number }>("SELECT reps, weight FROM SessionSet", []);
    expect(row?.weight).toBe(62.123);
    expect(row?.reps).toBe(8);
    expect(typeof row?.reps).toBe("number");
    await sql("UPDATE Session SET ended_at = 'y'");
  });

  test("DB-A06: withTransactionSync commits on return, and rolls back and rethrows on throw", async () => {
    await db().withTransactionSync(() => {
      insertPlan("kept");
    });
    const failure = new Error("boom");
    expect(() =>
      db().withTransactionSync(() => {
        insertPlan("gone");
        throw failure;
      }),
    ).toThrow(failure);
    expect(sql("SELECT title FROM WorkoutPlan")).toEqual([{ title: "kept" }]);
  });

  test("DB-A07: a NaN bind is stored as NULL: a NOT NULL insert fails and a nullable column gets NULL", async () => {
    allowNaNBind();
    expect(() => db().runSync("INSERT INTO WorkoutPlan (title) VALUES (?)", [NaN])).toThrow(/NOT NULL/);
    await db().runSync("INSERT INTO Exercise (name, tips) VALUES ('E', ?)", [NaN]);
    expect(sql("SELECT tips FROM Exercise")).toEqual([{ tips: null }]);
  });

  test("DB-A08: -0 bound into a REAL column reads back as 0", async () => {
    await insertPlan();
    await db().runSync("INSERT INTO Exercise (name) VALUES ('E')", []);
    await db().runSync(
      "INSERT INTO WorkoutExercise (exercise_id, workout_id, position, sets, reps, rest_secs) VALUES (1, 1, 1, 1, 8, 90)",
      [],
    );
    await db().runSync("INSERT INTO Session (workout_id, started_at, ended_at) VALUES (1, 'x', 'y')", []);
    await db().runSync("INSERT INTO SessionExercise (session_id, wk_ex_id) VALUES (1, 1)", []);
    await db().runSync("INSERT INTO SessionSet (sess_ex_id, set_idx, reps, weight) VALUES (1, 1, 8, ?)", [-0]);
    const [row] = sql<{ weight: number }>("SELECT weight FROM SessionSet");
    expect(row.weight).toBe(0);
  });
});

describe("strict binding", () => {
  test.each([
    ["undefined", undefined],
    ["Infinity", Infinity],
    ["-Infinity", -Infinity],
    ["a boolean", true],
    ["an object", { a: 1 }],
  ])("H-07: binding %s throws, naming the statement and the parameter", async (_name, value) => {
    expect(() => db().runSync("INSERT INTO WorkoutPlan (title) VALUES (?)", [value as never])).toThrow(
      /Strict bind: parameter 0 of "INSERT INTO WorkoutPlan \(title\) VALUES \(\?\)"/,
    );
    expect(() => db().getAllSync("SELECT * FROM WorkoutPlan WHERE id = ?", [value as never])).toThrow(/Strict bind/);
    expect(() => db().getFirstSync("SELECT * FROM WorkoutPlan WHERE id = ?", [value as never])).toThrow(/Strict bind/);
    expect(sql("SELECT * FROM WorkoutPlan")).toEqual([]);
  });

  test("H-07: a NaN bind fails the test unless the test allowed it", async () => {
    await db().getFirstSync("SELECT * FROM WorkoutPlan WHERE id = ?", [NaN]);
    expect(() => assertNoUnexpectedNaNBind()).toThrow(/NaN was bound as NULL: parameter 0 of "SELECT \* FROM WorkoutPlan/);
    allowNaNBind();
    expect(() => assertNoUnexpectedNaNBind()).not.toThrow();
    resetNaNBinds();
  });

  test("H-07: strings, finite numbers and null pass", async () => {
    await db().runSync("INSERT INTO Exercise (name, tips) VALUES (?, ?)", ["E", null]);
    expect(await db().getFirstSync("SELECT id FROM Exercise WHERE id = ?", [1])).toEqual({ id: 1 });
  });
});
