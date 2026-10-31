import { fireEvent, screen } from "@testing-library/react-native";

import { setFeedback, startSession, updateSet } from "@/services/tracking";
import { createPlan, modifyPlan } from "@/services/workout";

import { allowNaNBind, failOn, recordWrites, sql } from "../../test/db";
import { ex, planInput, sessionFeedback, sessionSets, trackSession } from "../../test/factories";
import { allowInconsistentDb } from "../../test/invariants";
import {
  expectDialog,
  goBack,
  pressButton,
  pressDialogButton,
  renderApp,
  settle,
  typeWeight,
} from "../../test/render";
import { at } from "../../test/time";

const NOW = "2026-10-30T12:00:00.000Z";
const weights = (session: number) => sessionSets(session).map(([, , , weight]) => weight);
const reps = (session: number) => sessionSets(session).map(([, , count]) => count);

/** The tracking screen of a plan with no history. */
async function tracking(sets = 3) {
  at(NOW);
  const plan = await createPlan(planInput({ title: "Push", exercises: [ex("Bench", { sets, tips: "elbows in" })] }));
  const session = await startSession(plan);
  await renderApp(`/workouts/tracking/${plan}`);
  return { plan, session };
}

const slider = (index: number) => screen.getAllByRole("adjustable")[index];
const release = (index: number, value: number) => fireEvent(slider(index), "slidingComplete", value);
const setRows = (log: ReturnType<typeof recordWrites>) =>
  log
    .writes()
    .filter((write) => write.table === "SessionSet")
    .map((write) => write.rowId);

describe("what tracking opens", () => {
  test("UI-T01 R-TRK-1: with no session in progress it says so and never starts one", async () => {
    const plan = await createPlan(planInput());
    await renderApp(`/workouts/tracking/${plan}`);
    expect(await screen.findByText("No session in progress for this plan")).toBeOnTheScreen();
    expect(sql("SELECT id FROM Session")).toEqual([]);
  });

  test("UI-T01 R-TRK-1: a session of another plan is not this plan's", async () => {
    const plan = await createPlan(planInput({ title: "Mine" }));
    const other = await createPlan(planInput({ title: "Other" }));
    await trackSession(other, { at: NOW, end: null });
    await renderApp(`/workouts/tracking/${plan}`);
    expect(await screen.findByText("No session in progress for this plan")).toBeOnTheScreen();
  });

  test("UI-T01 R-TRK-1: a newer clone of the same chain does not open the session of the older version", async () => {
    const original = await createPlan(planInput());
    await trackSession(original, { at: NOW, end: null });
    const clone = await modifyPlan(original, planInput({ exercises: [ex("Other")] }));
    await renderApp(`/workouts/tracking/${clone}`);
    expect(await screen.findByText("No session in progress for this plan")).toBeOnTheScreen();
  });

  test("UI-T01 SG-11 R-TRK-1: an id of abc shows the message", async () => {
    allowNaNBind();
    await renderApp("/workouts/tracking/abc");
    expect(await screen.findByText("No session in progress for this plan")).toBeOnTheScreen();
  });

  test("UI-T02 R-TRK-1: resuming shows the recorded reps, weights and feedback, the current title and the current tips", async () => {
    const plan = await createPlan(planInput({ title: "Old title", exercises: [ex("Bench", { sets: 1, tips: "old tips" })] }));
    const session = await trackSession(plan, { at: NOW, end: null, sets: [[{ reps: 5, weight: 42.5 }]], feedback: ["so far"] });
    await modifyPlan(plan, planInput({ title: "New title", exercises: [ex("Bench", { sets: 1, tips: "new tips" })] }));
    await renderApp(`/workouts/tracking/${plan}`);
    expect(await screen.findByText("New title")).toBeOnTheScreen();
    expect(screen.getByText("new tips")).toBeOnTheScreen();
    expect(screen.getByText("5 reps")).toBeOnTheScreen();
    expect(screen.getByLabelText("Type weight for set 1")).toHaveTextContent("42.5");
    expect(screen.getByPlaceholderText("Feedback").props.value).toBe("so far");
    expect(session).toBeGreaterThan(0);
  });
});

describe("values", () => {
  test("UI-T03 R-TRK-3 R-SES-RECORD: +/- writes reps immediately", async () => {
    const { session } = await tracking(1);
    await fireEvent.press(screen.getByLabelText("More reps for set 1"));
    expect(await screen.findByText("9 reps")).toBeOnTheScreen();
    expect(reps(session)).toEqual([9]);
    await fireEvent.press(screen.getByLabelText("Fewer reps for set 1"));
    await fireEvent.press(screen.getByLabelText("Fewer reps for set 1"));
    expect(reps(session)).toEqual([7]);
  });

  test("UI-T03 R-TRK-3: the minimum is 0", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 1, reps: 1 })] }));
    const session = await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    await fireEvent.press(screen.getByLabelText("Fewer reps for set 1"));
    expect(reps(session)).toEqual([0]);
    expect(screen.getByLabelText("Fewer reps for set 1")).toBeDisabled();
    await fireEvent.press(screen.getByLabelText("Fewer reps for set 1"));
    expect(reps(session)).toEqual([0]);
  });

  test("UI-T04 R-TRK-4: a slider release writes the weight, and sliding does not", async () => {
    const { session } = await tracking(1);
    await fireEvent(slider(0), "valueChange", 30);
    expect(weights(session)).toEqual([0]);
    await release(0, 30);
    expect(weights(session)).toEqual([30]);
    expect(screen.getByLabelText("Type weight for set 1")).toHaveTextContent("30");
  });
});

describe("the cascade", () => {
  test("UI-T05 R-TRK-5: the first set-1 change without history writes set 1 and every no-history set below it, which take its range", async () => {
    const { session } = await tracking();
    const log = recordWrites();
    await typeWeight(1, "150");
    expect(weights(session)).toEqual([150, 150, 150]);
    expect(setRows(log)).toHaveLength(3);
    for (const index of [0, 1, 2]) {
      expect(slider(index).props).toMatchObject({ minimumValue: 75, maximumValue: 225, value: 150 });
    }
  });

  test("UI-T05 R-TRK-5: sets with history are untouched", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 2 })] }));
    await trackSession(plan, { at: "2026-10-01T10:00:00.000Z", sets: [[10, 20]] });
    // Only set 2 keeps its history: set 1 has none, so it may cascade, but not over set 2.
    allowInconsistentDb("set-indexes");
    sql("DELETE FROM SessionSet WHERE set_idx = 1");
    const clone = await modifyPlan(plan, planInput({ exercises: [ex("Bench", { sets: 3 })] }));
    at(NOW);
    const session = await startSession(clone);
    await renderApp(`/workouts/tracking/${clone}`);
    expect(weights(session)).toEqual([0, 20, 0]);
    await release(0, 40);
    expect(weights(session)).toEqual([40, 20, 40]);
  });

  test("UI-T05 R-TRK-5: a set-1 change with history writes only that set", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 2 })] }));
    await trackSession(plan, { at: "2026-10-01T10:00:00.000Z", sets: [[60, 70]] });
    const clone = await modifyPlan(plan, planInput({ exercises: [ex("Bench", { sets: 3 })] }));
    at(NOW);
    const session = await startSession(clone);
    await renderApp(`/workouts/tracking/${clone}`);
    await release(0, 65);
    expect(weights(session)).toEqual([65, 70, 0]);
  });

  test("UI-T05 R-TRK-5: sets already at that value are not rewritten", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 3 })] }));
    const session = await startSession(plan);
    await updateSet(session, 1, 2, { weight: 40 });
    const [, second] = sql<{ id: number }>("SELECT id FROM SessionSet ORDER BY id");
    await renderApp(`/workouts/tracking/${plan}`);
    const log = recordWrites();
    await release(0, 40);
    expect(weights(session)).toEqual([40, 40, 40]);
    expect(setRows(log)).not.toContain(second.id);
    expect(setRows(log)).toHaveLength(2);
  });

  test("UI-T05 R-TRK-5: a second set-1 change and changes to other sets write only that set", async () => {
    const { session } = await tracking();
    await release(0, 40);
    expect(weights(session)).toEqual([40, 40, 40]);
    const log = recordWrites();
    await release(0, 50);
    expect(weights(session)).toEqual([50, 40, 40]);
    expect(setRows(log)).toHaveLength(1);
    log.clear();
    await release(1, 60);
    expect(weights(session)).toEqual([50, 60, 40]);
    expect(setRows(log)).toHaveLength(1);
  });

  test("UI-T05 R-TRK-5: leaving and returning allows a cascade again", async () => {
    at(NOW);
    await createPlan(planInput({ title: "Push", exercises: [ex("Bench", { sets: 2 })] }));
    await renderApp("/");
    await fireEvent.press(screen.getByText("Push"));
    await settle();
    await release(0, 40);
    await release(0, 50);
    expect(weights(1)).toEqual([50, 40]);
    await goBack();
    await pressButton(/^Resume Push/);
    await release(0, 60);
    expect(weights(1)).toEqual([60, 60]);
  });
});

describe("typed weights", () => {
  test("UI-T06 R-TRK-6: a typed weight inside the range keeps the range", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 1 })] }));
    await trackSession(plan, { at: "2026-10-01T10:00:00.000Z", sets: [[60]] });
    at(NOW);
    const session = await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    await typeWeight(1, "80");
    expect(weights(session)).toEqual([80]);
    expect(slider(0).props).toMatchObject({ minimumValue: 30, maximumValue: 90 });
  });

  test("UI-T06 R-TRK-6: a typed weight outside the range re-centres it", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 1 })] }));
    await trackSession(plan, { at: "2026-10-01T10:00:00.000Z", sets: [[60]] });
    at(NOW);
    const session = await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    await typeWeight(1, "200");
    expect(weights(session)).toEqual([200]);
    expect(slider(0).props).toMatchObject({ minimumValue: 100, maximumValue: 300 });
  });

  test("UI-T06 R-TRK-5 R-TRK-6: outside the range it cascades only when R-TRK-5 applies", async () => {
    const { session } = await tracking(2);
    await release(0, 40);
    await typeWeight(1, "200");
    expect(weights(session)).toEqual([200, 40]);
    expect(slider(0).props.minimumValue).toBe(100);
    expect(slider(1).props.minimumValue).toBe(0);
  });

  test("UI-T06 R-TRK-6: 0 is accepted", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 1 })] }));
    await trackSession(plan, { at: "2026-10-01T10:00:00.000Z", sets: [[60]] });
    at(NOW);
    const session = await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    await typeWeight(1, "0");
    expect(weights(session)).toEqual([0]);
  });

  test("UI-T06 R-TRK-6: invalid input writes nothing", async () => {
    await tracking(1);
    const log = recordWrites();
    await typeWeight(1, "heavy");
    expect(log.writes()).toEqual([]);
  });
});

describe("feedback", () => {
  const field = () => screen.getByPlaceholderText("Feedback");

  test("UI-T07 R-TRK-13: feedback is written on end-editing, and not while typing", async () => {
    const { session } = await tracking(1);
    await fireEvent.changeText(field(), "Heavy");
    expect(sessionFeedback(session)).toEqual([null]);
    await fireEvent(field(), "endEditing");
    expect(sessionFeedback(session)).toEqual(["Heavy"]);
  });

  test("UI-T07 R-TRK-13: Clear writes NULL", async () => {
    const { session } = await tracking(1);
    await setFeedback(session, 1, "text");
    await fireEvent.changeText(field(), "text");
    await fireEvent.press(screen.getByLabelText("Clear feedback for Bench"));
    expect(sessionFeedback(session)).toEqual([null]);
    expect(field().props.value).toBe("");
  });

  test("UI-T07 R-TRK-13 R-SES-FEEDBACK: an untouched prefill is not rewritten with a different value", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 1 })] }));
    await trackSession(plan, { at: "2026-10-01T10:00:00.000Z", feedback: ["  from last time  "] });
    at(NOW);
    const session = await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    expect(field().props.value).toBe("  from last time  ");
    const log = recordWrites();
    await fireEvent(field(), "endEditing");
    expect(sessionFeedback(session)).toEqual(["  from last time  "]);
    expect(log.writes().flatMap((write) => write.changed)).toEqual([]);
  });
});

describe("a failing write", () => {
  test("UI-T08 R-LAYER-2: a failed reps write shows 'Could not save reps', and the screen shows the database values again", async () => {
    const { session } = await tracking(1);
    const restore = failOn("SessionSet", "UPDATE");
    await fireEvent.press(screen.getByLabelText("More reps for set 1"));
    await expectDialog("Could not save reps", "injected");
    await pressDialogButton("OK");
    restore();
    expect(await screen.findByText("8 reps")).toBeOnTheScreen();
    expect(reps(session)).toEqual([8]);
  });

  test("UI-T08 R-LAYER-2: a failed weight write shows 'Could not save weight', and the screen shows the database values again", async () => {
    const { session } = await tracking(1);
    const restore = failOn("SessionSet", "UPDATE");
    await release(0, 30);
    await expectDialog("Could not save weight", "injected");
    await pressDialogButton("OK");
    restore();
    expect(screen.getByLabelText("Type weight for set 1")).toHaveTextContent("0");
    expect(weights(session)).toEqual([0]);
  });

  test("UI-T08 R-LAYER-2: a failed feedback write shows 'Could not save feedback', and the screen shows the database values again", async () => {
    const { session } = await tracking(1);
    const restore = failOn("SessionExercise", "UPDATE");
    await fireEvent.changeText(screen.getByPlaceholderText("Feedback"), "Heavy");
    await fireEvent(screen.getByPlaceholderText("Feedback"), "endEditing");
    await expectDialog("Could not save feedback", "injected");
    await pressDialogButton("OK");
    restore();
    expect(screen.getByPlaceholderText("Feedback").props.value).toBe("");
    expect(sessionFeedback(session)).toEqual([null]);
  });
});
