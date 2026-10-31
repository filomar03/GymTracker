import { all, get, getDb, run, transaction } from "@/db/client";

import { expectRejectedUnchanged, snapshotDb, sql } from "../../test/db";

const insertExercise = (name: string) => run("INSERT INTO Exercise (name) VALUES (?)", [name]);
const exerciseNames = () => all<{ name: string }>("SELECT name FROM Exercise ORDER BY id").map((row) => row.name);

describe("client", () => {
  test("DB-C01 R-SCOPE-2: getDb opens one handle, migrates once and has foreign_keys = 1", async () => {
    jest.isolateModules(() => {
      const client = require("@/db/client");
      const sqlite = require("expo-sqlite");
      expect(sqlite.__openCount()).toBe(0);
      const first = client.getDb();
      const second = client.getDb();
      expect(second).toBe(first);
      expect(sqlite.__openCount()).toBe(1);
      expect(client.get("PRAGMA foreign_keys")).toEqual({ foreign_keys: 1 });
      const tables = client
        .all("SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name")
        .map((row: { name: string }) => row.name);
      expect(tables).toEqual(["Exercise", "Session", "SessionExercise", "SessionSet", "WorkoutExercise", "WorkoutPlan"]);
      // A migration that ran again would bring this table back.
      client.run("DROP TABLE SessionSet");
      client.getDb();
      expect(client.get("SELECT name FROM sqlite_schema WHERE name = 'SessionSet'")).toBeNull();
    });
  });

  test("DB-C02: transaction returns the callback's value and commits", async () => {
    const id = await transaction(() => insertExercise("A"));
    expect(id).toBe(1);
    expect(exerciseNames()).toEqual(["A"]);
  });

  test("DB-C03: a throw rolls back every statement of the callback and rethrows the same error", async () => {
    insertExercise("kept");
    const failure = new Error("boom");
    let caught: unknown;
    try {
      await transaction(() => {
        insertExercise("gone 1");
        run("UPDATE Exercise SET name = 'renamed' WHERE id = 1");
        insertExercise("gone 2");
        throw failure;
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBe(failure);
    expect(exerciseNames()).toEqual(["kept"]);
  });

  test("DB-C04: a nested transaction joins the outer one, and an uncaught inner throw rolls back everything", async () => {
    await transaction(() => {
      insertExercise("outer");
      transaction(() => insertExercise("inner"));
    });
    expect(exerciseNames()).toEqual(["outer", "inner"]);

    await expectRejectedUnchanged(
      () =>
        transaction(() => {
          insertExercise("outer 2");
          transaction(() => {
            insertExercise("inner 2");
            throw new Error("inner failed");
          });
        }),
      "inner failed",
    );
  });

  test("DB-C05: an inner throw the outer callback catches does not undo the inner writes (no savepoints)", async () => {
    await transaction(() => {
      insertExercise("outer");
      try {
        transaction(() => {
          insertExercise("inner");
          throw new Error("caught by the outer callback");
        });
      } catch {
        // Carries on, as a service that catches and continues would.
      }
    });
    expect(exerciseNames()).toEqual(["outer", "inner"]);
  });

  test("DB-C06: a Promise-returning callback throws 'must be synchronous' and is rolled back", async () => {
    await expectRejectedUnchanged(
      () =>
        transaction(async () => {
          insertExercise("gone");
        }),
      /must be synchronous/,
    );
  });

  test("DB-C07: after a throw the depth is back to 0, so the next top-level transaction commits on its own", async () => {
    await expectRejectedUnchanged(() =>
      transaction(() => {
        transaction(() => {
          throw new Error("deep");
        });
      }),
    );
    await transaction(() => insertExercise("after"));
    // A real commit: a further BEGIN only succeeds when no transaction is open.
    getDb().execSync("BEGIN");
    getDb().execSync("ROLLBACK");
    expect(exerciseNames()).toEqual(["after"]);
    expect(get<{ n: number }>("SELECT COUNT(*) AS n FROM Exercise")?.n).toBe(1);
    expect(snapshotDb().Exercise).toHaveLength(1);
    expect(sql("SELECT name FROM Exercise")).toEqual([{ name: "after" }]);
  });
});
