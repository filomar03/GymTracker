import {
  completeSession,
  deleteSession,
  getTrackingState,
  sessionInProgress,
  setFeedback,
  startSession,
  recordSet,
  updateSet,
} from "@/services/tracking";
import { createPlan, deletePlan, getActivePlans, modifyPlan, reactivatePlan } from "@/services/workout";
import { idleTimers, timersFit } from "@/utils/tracking-timers";

import { expectRejectedUnchanged, sql } from "../../test/db";
import { createChain, ex, planInput, sessionFeedback, sessionSets, startingSets, trackSession } from "../../test/factories";
import { assertDbConsistent } from "../../test/invariants";
import { at } from "../../test/time";

const planIds = () => sql<{ id: number }>("SELECT id FROM WorkoutPlan ORDER BY id").map((row) => row.id);
const hiddenOf = (id: number) => sql<{ hidden: number }>("SELECT hidden FROM WorkoutPlan WHERE id = ?", [id])[0]?.hidden;
const parentOf = (id: number) => sql<{ parent_id: number | null }>("SELECT parent_id FROM WorkoutPlan WHERE id = ?", [id])[0]?.parent_id;
const endedAt = (id: number) => sql<{ ended_at: string | null }>("SELECT ended_at FROM Session WHERE id = ?", [id])[0]?.ended_at;

const INPUT = (reps = 8) => planInput({ title: "Tracked", exercises: [ex("A", { sets: 2, reps })] });
const START = "2026-10-21T10:00:00.000Z";

/** A plan with a session in progress. */
async function tracked() {
  const original = await createPlan(INPUT());
  const session = await trackSession(original, { at: START, end: null });
  return { original, session };
}

describe("attacks on the chain with a session in progress", () => {
  test("SC-01 R-PLAN-MODIFY R-SES-RECORD R-SES-SEED: modifying the tracked plan clones it, and the session stays on the original and keeps working", async () => {
    const { original, session } = await tracked();
    const clone = await modifyPlan(original, INPUT(10));
    assertDbConsistent();
    expect(hiddenOf(original)).toBe(1);
    expect((await sessionInProgress())?.planId).toBe(original);

    await recordSet(session, 1, 1, 8, 42);
    assertDbConsistent();
    await setFeedback(session, 1, "mid-edit");
    assertDbConsistent();
    const state = await getTrackingState(original);
    expect(state?.exercises[0].sets[0].weight).toBe(42);
    expect(state?.exercises[0].feedback).toBe("mid-edit");

    at("2026-10-21T11:00:00.000Z");
    await completeSession(session);
    assertDbConsistent();

    // Set 2 was never performed: completing stored it with 0 reps and its seed (0).
    expect(sessionSets(session)).toEqual([
      [1, 1, 8, 42],
      [1, 2, 0, 0],
    ]);
    const next = await startSession(clone);
    assertDbConsistent();
    expect(await startingSets(clone)).toEqual([
      [1, 1, 10, 42],
      [1, 2, 10, 0],
    ]);
    expect(sessionFeedback(next)).toEqual(["mid-edit"]);
  });

  test("SC-02 R-PLAN-MODIFY R-INV-3: modifying twice mid-session leaves O with the session and C1 hidden with a child", async () => {
    const { original } = await tracked();
    const c1 = await modifyPlan(original, INPUT(9));
    assertDbConsistent();
    const c2 = await modifyPlan(c1, INPUT(10));
    assertDbConsistent();
    expect((await sessionInProgress())?.planId).toBe(original);
    expect(hiddenOf(original)).toBe(1);
    expect(hiddenOf(c1)).toBe(1);
    expect(hiddenOf(c2)).toBe(0);
    expect(parentOf(c2)).toBe(c1);
  });

  /** SC-03's state: O holds the session, is a hidden tail, and the chain has no active plan. */
  async function noActivePlan() {
    const { original, session } = await tracked();
    const clone = await modifyPlan(original, INPUT(9));
    assertDbConsistent();
    await deletePlan(clone);
    assertDbConsistent();
    return { original, clone, session };
  }

  test("SC-03 R-PLAN-DELETE R-PLAN-DEFERRED: modify then delete the clone leaves O a hidden tail with the session, and no active plan", async () => {
    const { original, clone } = await noActivePlan();
    expect(planIds()).toEqual([original]);
    expect(planIds()).not.toContain(clone);
    expect(hiddenOf(original)).toBe(1);
    expect(await getActivePlans()).toEqual([]);
    expect((await sessionInProgress())?.planId).toBe(original);
  });

  test("SC-04 R-SES-COMPLETE R-PLAN-REACTIVATE: after SC-03, completing leaves O archived, and reactivating un-hides it in place", async () => {
    const { original, session } = await noActivePlan();
    at("2026-10-21T11:00:00.000Z");
    await completeSession(session);
    assertDbConsistent();
    expect(endedAt(session)).toBe("2026-10-21T11:00:00.000Z");
    expect(hiddenOf(original)).toBe(1);

    expect(await reactivatePlan(original)).toBe(original);
    assertDbConsistent();
    expect(hiddenOf(original)).toBe(0);
    expect((await getActivePlans()).map((card) => card.id)).toEqual([original]);
  });

  test("SC-05 R-SES-DELETE R-PLAN-DEFERRED: after SC-03, discarding removes O and walks up its ancestors, so the chain may vanish", async () => {
    const [root, original] = await createChain(2, INPUT());
    const session = await trackSession(original, { at: START, end: null });
    const clone = await modifyPlan(original, INPUT(20));
    assertDbConsistent();
    await deletePlan(clone);
    assertDbConsistent();
    expect(planIds()).toEqual([root, original]);

    await deleteSession(session);
    assertDbConsistent();
    expect(planIds()).toEqual([]);
    expect(await sessionInProgress()).toBeNull();
  });

  test("SC-06 R-PLAN-DEFERRED: O to C1 to C2 mid-session, then deleting C2 removes C1 and stops at O", async () => {
    const { original } = await tracked();
    const c1 = await modifyPlan(original, INPUT(9));
    assertDbConsistent();
    const c2 = await modifyPlan(c1, INPUT(10));
    assertDbConsistent();
    await deletePlan(c2);
    assertDbConsistent();
    expect(planIds()).toEqual([original]);
    expect(hiddenOf(original)).toBe(1);
  });

  test("SC-07 R-PLAN-DELETE R-SES-COMPLETE: deleting the tracked tail hides it, and completing leaves an archived plan with a completed session", async () => {
    const { original, session } = await tracked();
    await deletePlan(original);
    assertDbConsistent();
    expect(hiddenOf(original)).toBe(1);
    at("2026-10-21T11:00:00.000Z");
    await completeSession(session);
    assertDbConsistent();
    expect(hiddenOf(original)).toBe(1);
    expect(endedAt(session)).not.toBeNull();
  });

  test("SC-07 R-PLAN-DELETE R-SES-DELETE: deleting the tracked tail hides it, and discarding hard-deletes it through the walk", async () => {
    const { original, session } = await tracked();
    await deletePlan(original);
    assertDbConsistent();
    await deleteSession(session);
    assertDbConsistent();
    expect(planIds()).toEqual([]);
  });

  /** An older version P, and a tail T holding the in-progress session, with P just reactivated over it. */
  async function reactivatedOverTracked() {
    const [p, t] = await createChain(2, INPUT());
    const session = await trackSession(t, { at: START, end: null });
    const clone = await reactivatePlan(p);
    assertDbConsistent();
    return { p, t, session, clone };
  }

  test("SC-08 R-PLAN-REACTIVATE: reactivating an older version hides the tracked tail, which keeps its session and completes", async () => {
    const { t, session, clone } = await reactivatedOverTracked();
    expect(hiddenOf(t)).toBe(1);
    expect(hiddenOf(clone)).toBe(0);
    expect(parentOf(clone)).toBe(t);
    expect((await sessionInProgress())?.planId).toBe(t);
    at("2026-10-21T11:00:00.000Z");
    await completeSession(session);
    assertDbConsistent();
    expect(endedAt(session)).not.toBeNull();
  });

  test("SC-08 R-PLAN-REACTIVATE R-INV-3: after reactivating over the tracked tail, discarding keeps the tail, which now has a child", async () => {
    const { p, t, session, clone } = await reactivatedOverTracked();
    await deleteSession(session);
    assertDbConsistent();
    expect(planIds()).toEqual([p, t, clone]);
    expect(hiddenOf(t)).toBe(1);
  });

  test("SC-09 R-INV-4 R-SES-START: starting the new clone while the original's session is in progress is rejected", async () => {
    const { original, session } = await tracked();
    const clone = await modifyPlan(original, INPUT(9));
    assertDbConsistent();
    await expectRejectedUnchanged(
      () => startSession(clone),
      `Cannot start a session: session ${session} ("Tracked") is still in progress`,
    );
  });

  test("SC-10 R-INV-4 R-SES-START: starting the archived plan that holds the session is rejected with the in-progress message", async () => {
    const { original, session } = await tracked();
    await modifyPlan(original, INPUT(9));
    assertDbConsistent();
    await expectRejectedUnchanged(
      () => startSession(original),
      `Cannot start a session: session ${session} ("Tracked") is still in progress`,
    );
  });

  test("SC-11 R-PLAN-MODIFY R-DB-EXERCISE: a tips-only edit mid-session keeps the id, shows the new tips and leaves the timer shape", async () => {
    const { original } = await tracked();
    const before = await getTrackingState(original);
    expect(await modifyPlan(original, planInput({ title: "Tracked", exercises: [ex("A", { sets: 2, tips: "new tips" })] }))).toBe(original);
    assertDbConsistent();
    const after = await getTrackingState(original);
    expect(after?.exercises[0].tips).toBe("new tips");
    expect(timersFit(idleTimers(before!), after!)).toBe(true);
  });

  test("SC-12 R-PLAN-MODIFY: a title-only edit mid-session changes the planTitle of the session in progress", async () => {
    const { original } = await tracked();
    await modifyPlan(original, { ...INPUT(), title: "Renamed" });
    assertDbConsistent();
    expect((await sessionInProgress())?.planTitle).toBe("Renamed");
  });

  test("SC-13 R-SES-DELETE R-SES-SEED: start, discard, start again: the new session is clean and seeds only from completed history", async () => {
    const id = await createPlan(INPUT());
    await trackSession(id, { at: "2026-10-20T10:00:00.000Z", sets: [[50, 55]], feedback: ["old"] });
    const discarded = await trackSession(id, {
      at: "2026-10-21T10:00:00.000Z",
      end: null,
      sets: [[{ reps: 1, weight: 99 }, 98]],
      feedback: ["discarded"],
    });
    await deleteSession(discarded);
    assertDbConsistent();
    at("2026-10-21T10:30:00.000Z");
    const fresh = await startSession(id);
    assertDbConsistent();
    expect(sessionSets(fresh)).toEqual([]);
    expect(await startingSets(id)).toEqual([
      [1, 1, 8, 50],
      [1, 2, 8, 55],
    ]);
    expect(sessionFeedback(fresh)).toEqual(["old"]);
  });

  test("SC-14 R-INV-4 R-SES-START: the single-session rule releases on completion", async () => {
    const a = await createPlan(planInput({ title: "A" }));
    const b = await createPlan(planInput({ title: "B" }));
    const first = await trackSession(a, { at: START, end: null });
    await expectRejectedUnchanged(() => startSession(b));
    at("2026-10-21T11:00:00.000Z");
    await completeSession(first);
    assertDbConsistent();
    await startSession(b);
    assertDbConsistent();
    expect((await sessionInProgress())?.planId).toBe(b);
  });

  test.each([
    ["archived", async (id: number) => deletePlan(id)],
    ["cloned", async (id: number) => void (await modifyPlan(id, INPUT(9)))],
  ])("SC-15 R-SES-RECORD: updateSet on a completed session after its plan was %s still works", async (_name, change) => {
    const id = await createPlan(INPUT());
    const session = await trackSession(id, { at: START, sets: [[50, 55]] });
    await change(id);
    assertDbConsistent();
    await updateSet(session, 1, 2, { reps: 3, weight: 77.5 });
    assertDbConsistent();
    expect(sessionSets(session)).toEqual([
      [1, 1, 8, 50],
      [1, 2, 3, 77.5],
    ]);
  });
});
