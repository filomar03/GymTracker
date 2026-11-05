import { completeSession, deleteSession, recordSet, setFeedback, startSession, updateSet } from "@/services/tracking";
import { createPlan, deletePlan, modifyPlan, reactivatePlan } from "@/services/workout";

import { expectRejectedUnchanged, failOn } from "../../test/db";
import { createChain, ex, planInput, trackSession } from "../../test/factories";

const THREE_SETS = planInput({ exercises: [ex("A", { sets: 3 }), ex("B", { sets: 3 })] });

describe("every multi-row operation is all or nothing", () => {
  test("SA-01 R-SES-START: the 2nd SessionExercise insert of startSession", async () => {
    const plan = await createPlan(THREE_SETS);
    failOn("SessionExercise", "INSERT", "(SELECT COUNT(*) FROM SessionExercise) = 1");
    await expectRejectedUnchanged(() => startSession(plan), "injected");
  });

  test("SA-01 R-SES-COMPLETE: the 3rd SessionSet insert of completeSession's fill", async () => {
    const plan = await createPlan(THREE_SETS);
    const session = await trackSession(plan, { at: "2026-10-21T10:00:00.000Z", end: null, sets: [[10]] });
    failOn("SessionSet", "INSERT", "NEW.set_idx = 3");
    await expectRejectedUnchanged(() => completeSession(session), "injected");
  });

  test("SA-01 R-PLAN-CREATE: the 2nd WorkoutExercise insert of createPlan", async () => {
    failOn("WorkoutExercise", "INSERT", "NEW.position = 2");
    await expectRejectedUnchanged(() => createPlan(THREE_SETS), "injected");
  });

  test("SA-01 R-PLAN-MODIFY: the hidden = 1 update of modifyPlan's clone path", async () => {
    const plan = await createPlan(THREE_SETS);
    failOn("WorkoutPlan", "UPDATE", "NEW.hidden = 1");
    await expectRejectedUnchanged(
      () => modifyPlan(plan, planInput({ exercises: [ex("A", { sets: 2 })] })),
      "injected",
    );
  });

  test("SA-01 R-PLAN-MODIFY: the tips update of modifyPlan's in-place path", async () => {
    const plan = await createPlan(THREE_SETS);
    failOn("Exercise", "UPDATE", "NEW.name = 'B'");
    await expectRejectedUnchanged(
      () =>
        modifyPlan(plan, {
          title: "Renamed",
          exercises: [ex("A", { sets: 3, tips: "written first" }), ex("B", { sets: 3, tips: "fails" })],
        }),
      "injected",
    );
  });

  test("SA-01 R-PLAN-MODIFY R-DB-EXERCISE: an Exercise insert for a new name inside modifyPlan", async () => {
    const plan = await createPlan(THREE_SETS);
    failOn("Exercise", "INSERT");
    await expectRejectedUnchanged(() => modifyPlan(plan, planInput({ exercises: [ex("A"), ex("New")] })), "injected");
  });

  test("SA-01 R-PLAN-DELETE R-PLAN-DEFERRED: the ancestor delete inside deletePlan's cascade", async () => {
    const [root, , tail] = await createChain(3);
    failOn("WorkoutPlan", "DELETE", `OLD.id = ${root}`);
    await expectRejectedUnchanged(() => deletePlan(tail), "injected");
  });

  test("SA-01 R-PLAN-REACTIVATE: the tail-hide update of reactivatePlan's clone path", async () => {
    const [root] = await createChain(3);
    failOn("WorkoutPlan", "UPDATE", "NEW.hidden = 1");
    await expectRejectedUnchanged(() => reactivatePlan(root), "injected");
  });

  test("SA-01 R-SES-DELETE R-PLAN-DEFERRED: the plan delete inside deleteSession's deferred walk", async () => {
    const plan = await createPlan(THREE_SETS);
    const session = await trackSession(plan, { at: "2026-10-21T10:00:00.000Z" });
    await deletePlan(plan);
    failOn("WorkoutPlan", "DELETE");
    await expectRejectedUnchanged(() => deleteSession(session), "injected");
  });
});

describe("a single-statement write", () => {
  async function session() {
    const plan = await createPlan(THREE_SETS);
    return trackSession(plan, { at: "2026-10-21T10:00:00.000Z", end: null });
  }

  test("SA-02 R-SES-RECORD: an updateSet that fails leaves its row unchanged", async () => {
    const plan = await createPlan(THREE_SETS);
    const id = await trackSession(plan, { at: "2026-10-21T10:00:00.000Z" });
    failOn("SessionSet", "UPDATE");
    await expectRejectedUnchanged(() => updateSet(id, 1, 1, { reps: 1, weight: 1 }), "injected");
  });

  test("SA-02 R-SES-RECORD: a recordSet that fails stores nothing", async () => {
    const id = await session();
    failOn("SessionSet", "INSERT");
    await expectRejectedUnchanged(() => recordSet(id, 1, 1, 8, 60), "injected");
  });

  test("SA-02 R-SES-RECORD: a setFeedback that fails leaves its row unchanged", async () => {
    const id = await session();
    failOn("SessionExercise", "UPDATE");
    await expectRejectedUnchanged(() => setFeedback(id, 1, "text"), "injected");
  });

  test("SA-02 R-SES-COMPLETE: a completeSession that fails leaves its row unchanged", async () => {
    const id = await session();
    failOn("Session", "UPDATE");
    await expectRejectedUnchanged(() => completeSession(id), "injected");
  });
});
