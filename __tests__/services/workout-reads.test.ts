import { getSessionReplay, sessionInProgress, updateSet } from "@/services/tracking";
import {
  createPlan,
  deletePlan,
  getActivePlans,
  getEstimatedDuration,
  getPlanDetail,
  modifyPlan,
} from "@/services/workout";

import { chainColorSlots } from "@/services/chain";

import { sql } from "../../test/db";
import { ex, planInput, trackSession } from "../../test/factories";
import { allowInconsistentDb } from "../../test/invariants";
import { at } from "../../test/time";

const titles = async () => (await getActivePlans()).map((card) => card.title);

describe("plan reads", () => {
  test("SQ-01 R-PLAN-MRU: never-tracked plans first by id, then latest completed start ascending, ties by id", async () => {
    const never2 = await createPlan(planInput({ title: "never 1" }));
    const old = await createPlan(planInput({ title: "old" }));
    const tieA = await createPlan(planInput({ title: "tie a" }));
    const tieB = await createPlan(planInput({ title: "tie b" }));
    const recent = await createPlan(planInput({ title: "recent" }));
    await createPlan(planInput({ title: "never 2" }));
    expect(never2).toBeLessThan(old);

    await trackSession(old, { at: "2026-10-01T10:00:00.000Z" });
    await trackSession(tieA, { at: "2026-10-10T10:00:00.000Z" });
    await trackSession(tieB, { at: "2026-10-10T10:00:00.000Z" });
    await trackSession(recent, { at: "2026-10-20T10:00:00.000Z" });
    await trackSession(old, { at: "2026-09-01T10:00:00.000Z" });

    expect(await titles()).toEqual(["never 1", "never 2", "old", "tie a", "tie b", "recent"]);
  });

  test("SQ-02 R-PLAN-MRU R-PLAN-ESTIMATE: a fresh clone has no date or estimate, even when its ancestors were tracked", async () => {
    const v1 = await createPlan(planInput());
    await trackSession(v1, { at: "2026-10-01T10:00:00.000Z" });
    const v2 = await modifyPlan(v1, planInput({ exercises: [ex("Other")] }));
    expect(await getActivePlans()).toEqual([{ id: v2, title: "Push", colorSlot: 0 }]);
    expect(await getEstimatedDuration(v1)).toBe(3600);
    expect(await getEstimatedDuration(v2)).toBeNull();
  });

  test("SQ-03 R-HOME-3 R-PLAN-MRU: starting, recording and leaving a session in progress changes no card", async () => {
    const a = await createPlan(planInput({ title: "A" }));
    const b = await createPlan(planInput({ title: "B" }));
    await trackSession(a, { at: "2026-10-01T10:00:00.000Z" });
    const before = await getActivePlans();
    const session = await trackSession(b, { at: "2026-10-05T10:00:00.000Z", end: null, sets: [[50]] });
    await updateSet(session, 1, 1, { weight: 60 });
    expect(await getActivePlans()).toEqual(before);
    expect(before.map((card) => card.title)).toEqual(["B", "A"]);
  });

  test("SQ-04 R-PLAN-MRU: hidden plans are excluded", async () => {
    const a = await createPlan(planInput({ title: "A" }));
    await createPlan(planInput({ title: "B" }));
    await trackSession(a, { at: "2026-10-01T10:00:00.000Z" });
    await deletePlan(a);
    expect(await titles()).toEqual(["B"]);
  });

  test("SQ-05 R-PLAN-ESTIMATE: the median of the 10 most recent completed durations, null when none, ignoring in-progress and unusable sessions", async () => {
    allowInconsistentDb("ended-before-started");
    const id = await createPlan(planInput());
    expect(await getEstimatedDuration(id)).toBeNull();

    // 30 and 90 min: the mean of the middle pair.
    await trackSession(id, { at: "2026-10-01T10:00:00.000Z", end: "2026-10-01T10:30:00.000Z" });
    await trackSession(id, { at: "2026-10-02T10:00:00.000Z", end: "2026-10-02T11:30:00.000Z" });
    expect(await getEstimatedDuration(id)).toBe(3600);
    expect((await getActivePlans())[0].estimatedDurationSeconds).toBe(3600);

    // A 300 min outlier: the median is 90 min, not the 140 min average.
    await trackSession(id, { at: "2026-10-03T10:00:00.000Z", end: "2026-10-03T15:00:00.000Z" });
    expect(await getEstimatedDuration(id)).toBe(5400);
    expect((await getActivePlans())[0].estimatedDurationSeconds).toBe(5400);

    // The clock moved back between the start and the end.
    await trackSession(id, { at: "2026-10-04T10:00:00.000Z", end: "2026-10-04T09:00:00.000Z" });
    expect(await getEstimatedDuration(id)).toBe(5400);

    await trackSession(id, { at: "2026-10-05T10:00:00.000Z", end: null });
    expect(await getEstimatedDuration(id)).toBe(5400);
  });

  test("SQ-10 R-PLAN-COLOR: a chain's colour slot is its root's rank by id among all roots, clones and gaps included, and cards carry it", async () => {
    const a1 = await createPlan(planInput({ title: "A" }));
    const a2 = await modifyPlan(a1, planInput({ title: "A", exercises: [ex("B")] }));
    const b1 = await createPlan(planInput({ title: "B" }));
    const b2 = await modifyPlan(b1, planInput({ title: "B", exercises: [ex("C")] }));
    const c1 = await createPlan(planInput({ title: "C" }));
    // Roots a1, b1, c1, with clone ids between them.
    expect([a1, b1, c1]).toEqual([1, 3, 5]);
    expect(Object.fromEntries(chainColorSlots())).toEqual({ [a1]: 0, [a2]: 0, [b1]: 1, [b2]: 1, [c1]: 2 });
    const cards = await getActivePlans();
    expect(Object.fromEntries(cards.map((card) => [card.title, card.colorSlot]))).toEqual({ A: 0, B: 1, C: 2 });

    // A clone keeps its chain's slot, and no other slot moves.
    const c2 = await modifyPlan(c1, planInput({ title: "C", exercises: [ex("D")] }));
    expect(chainColorSlots().get(c2)).toBe(2);
    expect(Object.fromEntries((await getActivePlans()).map((card) => [card.title, card.colorSlot]))).toEqual({ A: 0, B: 1, C: 2 });
  });

  test("SQ-10 R-PLAN-COLOR R-PLAN-DELETE: a hidden tracked chain keeps its slot; removing a never-tracked root shifts the chains after it", async () => {
    const a = await createPlan(planInput({ title: "A" }));
    const b = await createPlan(planInput({ title: "B" }));
    const c = await createPlan(planInput({ title: "C" }));
    const d = await createPlan(planInput({ title: "D" }));
    await trackSession(a, { at: "2026-10-01T10:00:00.000Z" });

    // Tracked: hidden, its root row stays, so nothing shifts.
    await deletePlan(a);
    expect(Object.fromEntries(chainColorSlots())).toEqual({ [a]: 0, [b]: 1, [c]: 2, [d]: 3 });
    expect((await getActivePlans()).map((card) => card.colorSlot)).toEqual([1, 2, 3]);

    // Never tracked: its root row goes, and the later chains move down one.
    await deletePlan(b);
    expect(Object.fromEntries(chainColorSlots())).toEqual({ [a]: 0, [c]: 1, [d]: 2 });
    expect(Object.fromEntries((await getActivePlans()).map((card) => [card.title, card.colorSlot]))).toEqual({ C: 1, D: 2 });
  });

  test("SQ-10 R-PLAN-COLOR: plans on a corrupt cycle, which has no root, get no slot, and their card falls back to 0", async () => {
    // Both plans stay active, so each also has a child (R-INV-2).
    allowInconsistentDb("chain-acyclic", "R-INV-2");
    const a = await createPlan(planInput({ title: "A" }));
    const b = await createPlan(planInput({ title: "B" }));
    sql(`UPDATE WorkoutPlan SET parent_id = ${b} WHERE id = ${a}`);
    sql(`UPDATE WorkoutPlan SET parent_id = ${a} WHERE id = ${b}`);
    expect(chainColorSlots().size).toBe(0);
    expect((await getActivePlans()).map((card) => card.colorSlot)).toEqual([0, 0]);
  });

  test("SQ-06 R-VIEW-1 R-VIEW-3: getPlanDetail gives the parent, archived, canReactivateParent and hasChild flags", async () => {
    const root = await createPlan(planInput({ title: "v1" }));
    const middle = await modifyPlan(root, planInput({ title: "v2", exercises: [ex("B")] }));
    const tail = await modifyPlan(middle, planInput({ title: "v3", exercises: [ex("C")] }));

    expect(await getPlanDetail(root)).toMatchObject({
      parent: null,
      archived: true,
      canReactivateParent: false,
      hasChild: true,
    });
    expect(await getPlanDetail(middle)).toMatchObject({
      parent: { id: root, title: "v1" },
      archived: true,
      canReactivateParent: true,
      hasChild: true,
    });
    expect(await getPlanDetail(tail)).toMatchObject({
      parent: { id: middle, title: "v2" },
      archived: false,
      canReactivateParent: true,
      hasChild: false,
    });
    expect((await getPlanDetail(tail))?.exercises).toEqual([{ name: "C", tips: null, sliderStep: 0.5, sets: 3, reps: 8, restSecs: 90, rir: 2 }]);
    expect(await getPlanDetail(999)).toBeNull();

    const lone = await createPlan(planInput({ title: "lone" }));
    expect(await getPlanDetail(lone)).toMatchObject({ parent: null, archived: false, canReactivateParent: false, hasChild: false });
    await trackSession(tail, { at: "2026-10-01T10:00:00.000Z" });
    await deletePlan(tail);
    expect(await getPlanDetail(tail)).toMatchObject({ archived: true, hasChild: false });
  });

  test("SQ-07 R-SES-START: sessionInProgress returns id, plan id, title and start, also when the plan is hidden", async () => {
    expect(await sessionInProgress()).toBeNull();
    const plan = await createPlan(planInput({ title: "Tracked" }));
    const session = await trackSession(plan, { at: "2026-10-01T10:00:00.000Z", end: null });
    const expected = { id: session, planId: plan, planTitle: "Tracked", startedAt: "2026-10-01T10:00:00.000Z" };
    expect(await sessionInProgress()).toEqual(expected);
    await deletePlan(plan);
    expect(await sessionInProgress()).toEqual(expected);
  });

  test("SQ-08 R-SES-RECORD: getSessionReplay returns plan order, set order and the exact stored values", async () => {
    const plan = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 2 }), ex("B", { sets: 1 })] }));
    const session = await trackSession(plan, {
      at: "2026-10-01T10:00:00.000Z",
      sets: [[{ reps: 5, weight: 62.123 }, 0], [{ reps: 3, weight: 100 }]],
      feedback: [null, "good"],
    });
    expect(await getSessionReplay(session)).toEqual({
      planId: plan,
      workoutTitle: "P",
      startedAt: "2026-10-01T10:00:00.000Z",
      endedAt: "2026-10-01T11:00:00.000Z",
      exercises: [
        {
          exerciseId: 1,
          name: "A",
          settings: { sets: 2, reps: 8, rir: 2, restSecs: 90 },
          feedback: null,
          sets: [
            { setIdx: 1, reps: 5, weight: 62.123 },
            { setIdx: 2, reps: 8, weight: 0 },
          ],
        },
        {
          exerciseId: 2,
          name: "B",
          settings: { sets: 1, reps: 8, rir: 2, restSecs: 90 },
          feedback: "good",
          sets: [{ setIdx: 1, reps: 3, weight: 100 }],
        },
      ],
    });
    expect(await getSessionReplay(999)).toBeNull();
  });

  test("SQ-11 R-SESS-3: each replay exercise reports its settings in the version the session was tracked on, not the plan's latest", async () => {
    const v1 = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 4, reps: 8, rir: 1, restSecs: 120 })] }));
    const session = await trackSession(v1, { at: "2026-10-01T10:00:00.000Z" });
    await modifyPlan(v1, planInput({ title: "P", exercises: [ex("A", { sets: 3, reps: 12, rir: 3, restSecs: 60 })] }));
    const replay = await getSessionReplay(session);
    expect(replay?.exercises[0].settings).toEqual({ sets: 4, reps: 8, rir: 1, restSecs: 120 });
  });

  test("SQ-09 R-PLAN-MRU: a session started in the future stays last until another session is newer", async () => {
    const future = await createPlan(planInput({ title: "future" }));
    const present = await createPlan(planInput({ title: "present" }));
    await trackSession(future, { at: "2030-01-01T10:00:00.000Z" });
    at("2026-10-01T12:00:00.000Z");
    await trackSession(present, { at: "2026-10-01T10:00:00.000Z" });
    expect(await titles()).toEqual(["present", "future"]);
    await trackSession(present, { at: "2031-01-01T10:00:00.000Z" });
    expect(await titles()).toEqual(["future", "present"]);
  });
});
