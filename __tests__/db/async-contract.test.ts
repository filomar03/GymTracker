/**
 * Async readiness (design D16). Sync calls cannot interleave, so these pass
 * trivially today. Once the services are async they guard the interleavings
 * that could break the invariants.
 */
import { get } from "@/db/client";
import { completeSession, deleteSession, sessionInProgress, startSession } from "@/services/tracking";
import { createPlan, deletePlan, getActivePlans, modifyPlan } from "@/services/workout";

import { failOn, sql } from "../../test/db";
import { ex, planInput } from "../../test/factories";
import { at } from "../../test/time";

type Outcome<T> = { ok: true; value: T } | { ok: false; error: Error };

/** An operation's result as a value, so `Promise.all` waits for every operation. */
async function outcome<T>(operation: () => T | Promise<T>): Promise<Outcome<T>> {
  try {
    return { ok: true, value: await operation() };
  } catch (error) {
    return { ok: false, error: error as Error };
  }
}

const rejections = <T,>(outcomes: Outcome<T>[]) => outcomes.filter((result) => !result.ok);

describe("async readiness", () => {
  test("DB-X01 R-INV-4: two concurrent starts create exactly one in-progress session, and the other is rejected", async () => {
    const a = await createPlan(planInput({ title: "A" }));
    const b = await createPlan(planInput({ title: "B" }));
    const results = await Promise.all([outcome(() => startSession(a)), outcome(() => startSession(b))]);
    expect(rejections(results)).toHaveLength(1);
    expect(sql("SELECT id FROM Session WHERE ended_at IS NULL")).toHaveLength(1);
    expect(sql("SELECT id FROM Session")).toHaveLength(1);
  });

  test("DB-X02 R-INV-1 R-PLAN-MODIFY: two concurrent modifies of one tail give one clone and one rejection", async () => {
    const plan = await createPlan(planInput());
    const first = planInput({ exercises: [ex("Bench press", { reps: 5 })] });
    const second = planInput({ exercises: [ex("Bench press", { reps: 6 })] });
    const results = await Promise.all([outcome(() => modifyPlan(plan, first)), outcome(() => modifyPlan(plan, second))]);
    expect(rejections(results)).toHaveLength(1);
    expect(sql("SELECT id FROM WorkoutPlan WHERE parent_id = ?", [plan])).toHaveLength(1);
    expect(sql("SELECT id FROM WorkoutPlan WHERE hidden = 0")).toHaveLength(1);
  });

  test("DB-X03: a failing transaction does not roll back the writes of an unrelated operation", async () => {
    failOn("WorkoutExercise", "INSERT", "NEW.sets = 77");
    const results = await Promise.all([
      outcome(() => createPlan(planInput({ title: "Doomed", exercises: [ex("A"), ex("B", { sets: 77 })] }))),
      outcome(() => createPlan(planInput({ title: "Unrelated" }))),
    ]);
    expect(results.map((result) => result.ok)).toEqual([false, true]);
    expect(sql("SELECT title FROM WorkoutPlan")).toEqual([{ title: "Unrelated" }]);
  });

  test.each([
    ["delete first", true],
    ["start first", false],
  ])("DB-X04 R-PLAN-DELETE: delete concurrent with start never leaves a session on a deleted plan (%s)", async (_order, deleteFirst) => {
    const plan = await createPlan(planInput());
    const operations = [outcome(() => deletePlan(plan)), outcome(() => startSession(plan))];
    if (!deleteFirst) operations.reverse();
    await Promise.all(operations);
    const row = get<{ hidden: number }>("SELECT hidden FROM WorkoutPlan WHERE id = ?", [plan]);
    const sessions = sql("SELECT id FROM Session");
    if (row) {
      expect(row.hidden).toBe(1);
      expect(sessions).toHaveLength(1);
    } else {
      expect(sessions).toHaveLength(0);
    }
    expect(await getActivePlans()).toEqual([]);
  });

  test.each([
    ["complete first", true],
    ["delete first", false],
  ])("DB-X05 R-SES-DELETE R-SES-COMPLETE: complete concurrent with delete ends in one of the two states (%s)", async (_order, completeFirst) => {
    at("2026-10-21T10:00:00.000Z");
    const plan = await createPlan(planInput());
    const session = await startSession(plan);
    const operations = [outcome(() => completeSession(session)), outcome(() => deleteSession(session))];
    if (!completeFirst) operations.reverse();
    const results = await Promise.all(operations);
    for (const result of rejections(results)) {
      expect((result as { error: Error }).error.message).toBe(`Session ${session} does not exist`);
    }
    const [row] = sql<{ ended_at: string | null }>("SELECT ended_at FROM Session WHERE id = ?", [session]);
    const sets = sql("SELECT id FROM SessionSet");
    if (row) {
      expect(row.ended_at).not.toBeNull();
      expect(sets).toHaveLength(6);
    } else {
      expect(sets).toHaveLength(0);
      expect(sql("SELECT id FROM SessionExercise")).toHaveLength(0);
    }
    expect(await sessionInProgress()).toBeNull();
  });

  test("DB-X06: every connection the client uses reports foreign_keys = 1", async () => {
    const readings = await Promise.all([
      outcome(() => get<{ foreign_keys: number }>("PRAGMA foreign_keys")),
      outcome(() => createPlan(planInput())),
      outcome(() => get<{ foreign_keys: number }>("PRAGMA foreign_keys")),
    ]);
    expect(readings[0]).toEqual({ ok: true, value: { foreign_keys: 1 } });
    expect(readings[2]).toEqual({ ok: true, value: { foreign_keys: 1 } });
    expect(() => sql("INSERT INTO Session (workout_id, started_at) VALUES (999, 'x')")).toThrow(/FOREIGN KEY/);
  });
});
