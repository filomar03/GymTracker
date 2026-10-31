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

  test("U-13 R-PLAN-ESTIMATE: sessionDurationSeconds is null in progress, unparsable or negative", () => {
    const started_at = "2026-10-21T10:00:00.000Z";
    expect(sessionDurationSeconds({ started_at, ended_at: "2026-10-21T10:30:00.000Z" })).toBe(1800);
    expect(sessionDurationSeconds({ started_at, ended_at: started_at })).toBe(0);
    expect(sessionDurationSeconds({ started_at, ended_at: null })).toBeNull();
    expect(sessionDurationSeconds({ started_at, ended_at: "nonsense" })).toBeNull();
    expect(sessionDurationSeconds({ started_at: "nonsense", ended_at: started_at })).toBeNull();
    expect(sessionDurationSeconds({ started_at, ended_at: "2026-10-21T09:00:00.000Z" })).toBeNull();
  });

  test("U-13 R-PLAN-ESTIMATE: estimateDurationSeconds averages completed sessions and ignores the rest", () => {
    const at = (m: number) => `2026-10-21T10:${String(m).padStart(2, "0")}:00.000Z`;
    expect(estimateDurationSeconds([])).toBeNull();
    expect(estimateDurationSeconds([{ started_at: at(0), ended_at: null }])).toBeNull();
    expect(
      estimateDurationSeconds([
        { started_at: at(0), ended_at: at(10) },
        { started_at: at(0), ended_at: at(20) },
        { started_at: at(0), ended_at: null },
        { started_at: at(30), ended_at: at(0) },
      ]),
    ).toBe(900);
  });
});

