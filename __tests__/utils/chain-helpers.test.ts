import {
  countPlanSessions,
  estimateDurationSeconds,
  getChainIds,
  getChild,
  getPlanSessions,
  placeholders,
  sessionDurationSeconds,
} from "@/services/chain";

import { sql } from "../../test/db";
import { createChain, planInput, trackSession } from "../../test/factories";
import { allowInconsistentDb } from "../../test/invariants";

describe("chain helpers", () => {
  test("U-13: placeholders lists one ? per value", () => {
    expect(placeholders(1)).toBe("?");
    expect(placeholders(3)).toBe("?, ?, ?");
  });

  test("U-13 R-INV-1: getChild returns the plan's single child, or null", async () => {
    const [root, tail] = await createChain(2);
    expect((await getChild(root))?.id).toBe(tail);
    expect(await getChild(tail)).toBeNull();
    expect(await getChild(999)).toBeNull();
  });

  test("U-13: getChainIds gives the same root to tail order from any member", async () => {
    const chain = await createChain(4);
    await createChain(2, planInput({ title: "Other" }));
    for (const id of chain) expect(await getChainIds(id)).toEqual(chain);
  });

  test("U-13: getChainIds is [] for a missing plan", async () => {
    expect(await getChainIds(999)).toEqual([]);
  });

  test("U-13: getChainIds is [] for a cycle", async () => {
    allowInconsistentDb("chain-acyclic");
    sql("INSERT INTO WorkoutPlan (id, title, parent_id, hidden) VALUES (1, 'a', NULL, 1), (2, 'b', 1, 1)");
    sql("UPDATE WorkoutPlan SET parent_id = 2 WHERE id = 1");
    expect(await getChainIds(1)).toEqual([]);
    expect(await getChainIds(2)).toEqual([]);
  });

  test("U-13: getPlanSessions orders by start, ties by id, and countPlanSessions counts exactly this version", async () => {
    const [v1, v2] = await createChain(2);
    const late = await trackSession(v2, { at: "2026-10-22T10:00:00.000Z" });
    const early = await trackSession(v2, { at: "2026-10-21T10:00:00.000Z" });
    const tie = await trackSession(v2, { at: "2026-10-22T10:00:00.000Z" });
    await trackSession(v2, { at: "2026-10-23T10:00:00.000Z", end: null });
    const sessions = await getPlanSessions(v2);
    expect(sessions.map((s) => s.id).slice(0, 3)).toEqual([early, late, tie]);
    expect(await countPlanSessions(v2)).toBe(4);
    expect(await countPlanSessions(v1)).toBe(0);
    expect(await getPlanSessions(v1)).toEqual([]);
  });

  test("U-13 R-PLAN-ESTIMATE: sessionDurationSeconds is null in progress, unparsable, zero-length or negative", () => {
    const started_at = "2026-10-21T10:00:00.000Z";
    expect(sessionDurationSeconds({ started_at, ended_at: "2026-10-21T10:30:00.000Z" })).toBe(1800);
    // Completing after the clock moved back stores the start as the end (KB-12 fix): no usable duration.
    expect(sessionDurationSeconds({ started_at, ended_at: started_at })).toBeNull();
    expect(sessionDurationSeconds({ started_at, ended_at: "2026-10-21T10:00:00.001Z" })).toBe(0.001);
    expect(sessionDurationSeconds({ started_at, ended_at: null })).toBeNull();
    expect(sessionDurationSeconds({ started_at, ended_at: "nonsense" })).toBeNull();
    expect(sessionDurationSeconds({ started_at: "nonsense", ended_at: started_at })).toBeNull();
    expect(sessionDurationSeconds({ started_at, ended_at: "2026-10-21T09:00:00.000Z" })).toBeNull();
  });

  test("U-13 R-PLAN-ESTIMATE: estimateDurationSeconds takes the median of the 10 most recent completed sessions, ignoring the rest", () => {
    /** A session `minutes` long, started on day `day`; `null` minutes is in progress, negative ends before it starts. */
    const session = (minutes: number | null, day = 1) => {
      const start = Date.UTC(2026, 9, day, 10);
      return {
        started_at: new Date(start).toISOString(),
        ended_at: minutes === null ? null : new Date(start + minutes * 60_000).toISOString(),
      };
    };
    const minutes = (sessions: ReturnType<typeof session>[]) => {
      const seconds = estimateDurationSeconds(sessions);
      return seconds === null ? null : seconds / 60;
    };
    // Odd and even counts, in any duration order.
    expect(minutes([session(300), session(30), session(40)])).toBe(40);
    expect(minutes([session(30), session(300), session(50), session(40)])).toBe(45);
    // Only the 10 most recent, in input order: the two oldest outliers drop out.
    const twelve = [session(120, 1), session(120, 2), ...Array.from({ length: 10 }, (_, k) => session(30, k + 3))];
    expect(minutes(twelve)).toBe(30);
    // Unusable and in-progress recent sessions take no place: the window is the
    // 10 most recent usable ones, 5 and 10 × 4 and 50 × 5 → (10 + 50) / 2. Were
    // they to take a place, the 5 would drop out and the median be 50.
    const usable = [200, 5, 10, 10, 10, 10, 50, 50, 50, 50, 50].map((m, k) => session(m, k + 1));
    expect(minutes([...usable, session(-5, 20), session(null, 21)])).toBe(30);
    expect(minutes(usable.slice(1))).toBe(30);
    // None completed.
    expect(estimateDurationSeconds([])).toBeNull();
    expect(estimateDurationSeconds([session(null), session(-5)])).toBeNull();
  });
});

