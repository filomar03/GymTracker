import { act, fireEvent, screen } from "@testing-library/react-native";
import { Keyboard, TextInput } from "react-native";

import { setFeedback, startSession } from "@/services/tracking";
import { createPlan, modifyPlan } from "@/services/workout";

import { allowNaNBind, failOn, recordWrites, sql } from "../../test/db";
import { ex, planInput, sessionFeedback, sessionSets, trackSession } from "../../test/factories";
import { allowInconsistentDb } from "../../test/invariants";
import {
  advance,
  dragWeight,
  expectDialog,
  goBack,
  holdAndRelease,
  pressButton,
  pressDialogButton,
  renderApp,
  settle,
  slideWeight,
  typeWeight,
} from "../../test/render";
import { at } from "../../test/time";

const NOW = "2026-10-30T12:00:00.000Z";
const weights = (session: number) => sessionSets(session).map(([, , , weight]) => weight);
const reps = (session: number) => sessionSets(session).map(([, , count]) => count);

/** The tracking screen of a plan with no history. */
async function tracking(sets = 3, sliderStep = 0.5) {
  at(NOW);
  const plan = await createPlan(planInput({ title: "Push", exercises: [ex("Bench", { sets, sliderStep, tips: "elbows in" })] }));
  const session = await startSession(plan);
  await renderApp(`/workouts/tracking/${plan}`);
  return { plan, session };
}

const slider = (index: number) => screen.getAllByRole("adjustable")[index];
const release = (index: number, value: number) => slideWeight(index, value);
const setWrites = (log: ReturnType<typeof recordWrites>) => log.writes().filter((write) => write.table === "SessionSet");
const skip = (index = 0) => fireEvent.press(screen.getAllByLabelText("Skip rest timer")[index]);
const nextSet = (index = 0) => fireEvent.press(screen.getAllByLabelText("Next set")[index]);
const previousSet = (index = 0) => fireEvent.press(screen.getAllByLabelText("Previous set")[index]);
const isEnabled = (node: { props: { accessibilityState?: { disabled?: boolean } } }) => !node.props.accessibilityState?.disabled;

/** Shows the first set of exercise card `index`. */
async function toFirstSet(index = 0) {
  while (isEnabled(screen.getAllByLabelText("Previous set")[index])) await previousSet(index);
}

/** From the first set of the first card, skips `count` timers in order: each skip stores its set and moves on. */
async function storeInOrder(count: number) {
  await toFirstSet();
  for (let k = 0; k < count; k++) await skip(0);
}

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

  test("UI-T02 R-TRK-1 R-TRK-10: resuming shows the recorded reps, weights and feedback, read-only, with the current title and tips", async () => {
    const plan = await createPlan(planInput({ title: "Old title", exercises: [ex("Bench", { sets: 1, tips: "old tips" })] }));
    const session = await trackSession(plan, { at: NOW, end: null, sets: [[{ reps: 5, weight: 42.5 }]], feedback: ["so far"] });
    await modifyPlan(plan, planInput({ title: "New title", exercises: [ex("Bench", { sets: 1, tips: "new tips" })] }));
    await renderApp(`/workouts/tracking/${plan}`);
    expect(await screen.findByText("New title")).toBeOnTheScreen();
    expect(screen.getByText("new tips")).toBeOnTheScreen();
    expect(screen.getByText("5 reps")).toBeOnTheScreen();
    expect(screen.getByLabelText("Type weight for set 1")).toHaveTextContent("42.5");
    expect(screen.getByLabelText("More reps for set 1")).toBeDisabled();
    expect(screen.getByPlaceholderText("Feedback").props.value).toBe("so far");
    expect(session).toBeGreaterThan(0);
  });
});

describe("values", () => {
  test("UI-T03 R-TRK-3 R-SES-RECORD: +/- changes the shown reps, stored only when the timer is skipped", async () => {
    const { session } = await tracking(1);
    await fireEvent.press(screen.getByLabelText("More reps for set 1"));
    expect(await screen.findByText("9 reps")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("Fewer reps for set 1"));
    await fireEvent.press(screen.getByLabelText("Fewer reps for set 1"));
    expect(screen.getByText("7 reps")).toBeOnTheScreen();
    expect(sessionSets(session)).toEqual([]);
    await skip();
    expect(sessionSets(session)).toEqual([[1, 1, 7, 0]]);
  });

  test("UI-T03 R-TRK-3: the minimum is 0", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 1, reps: 1 })] }));
    const session = await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    await fireEvent.press(screen.getByLabelText("Fewer reps for set 1"));
    expect(screen.getByText("0 reps")).toBeOnTheScreen();
    expect(screen.getByLabelText("Fewer reps for set 1")).toBeDisabled();
    await skip();
    expect(reps(session)).toEqual([0]);
  });

  test("UI-T04 R-TRK-4: a slider release shows the weight, which is stored when the timer is skipped", async () => {
    const { session } = await tracking(1);
    const drag = await dragWeight(0);
    await drag.to(30);
    await drag.end();
    expect(screen.getByLabelText("Type weight for set 1")).toHaveTextContent("30");
    expect(sessionSets(session)).toEqual([]);
    await skip();
    expect(weights(session)).toEqual([30]);
  });

  test("UI-T04 R-TRK-4: without history the slider is 0..100 in steps of 1, whatever the exercise's slider step", async () => {
    await tracking(1, 2.5);
    expect(slider(0).props).toMatchObject({ minimumValue: 0, maximumValue: 100, step: 1, value: 0 });
  });

  test("UI-T04 R-TRK-4: with history the slider is seed ± 10 of the exercise's slider step", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 1 }), ex("Squat", { sets: 1, sliderStep: 2.5 })] }));
    await trackSession(plan, { at: "2026-10-01T10:00:00.000Z", sets: [[100], [60]] });
    at(NOW);
    await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    expect(slider(0).props).toMatchObject({ minimumValue: 95, maximumValue: 105, step: 0.5, value: 100 });
    expect(slider(1).props).toMatchObject({ minimumValue: 35, maximumValue: 85, step: 2.5, value: 60 });
  });
});

describe("the cascade", () => {
  test("UI-T05 R-TRK-5: the first set-1 change without history sets set 1 and every no-history set below it, which take its range", async () => {
    const { session } = await tracking();
    const log = recordWrites();
    await typeWeight(1, "140");
    expect(setWrites(log)).toEqual([]);
    for (const k of [1, 2, 3]) {
      expect(screen.getByText(`Set ${k} / 3`)).toBeOnTheScreen();
      expect(slider(0).props).toMatchObject({ minimumValue: 135, maximumValue: 145, step: 0.5, value: 140 });
      if (k < 3) await nextSet();
    }
    await storeInOrder(3);
    expect(weights(session)).toEqual([140, 140, 140]);
  });

  test("UI-T05 R-TRK-5: a released value ripples down, the sliders staying 0..100", async () => {
    const { session } = await tracking(4);
    await release(0, 30);
    for (let k = 1; k < 4; k++) await nextSet();
    expect(slider(0).props).toMatchObject({ minimumValue: 0, maximumValue: 100, step: 1, value: 30 });
    await storeInOrder(4);
    expect(weights(session)).toEqual([30, 30, 30, 30]);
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
    await release(0, 40);
    await storeInOrder(3);
    expect(weights(session)).toEqual([40, 20, 40]);
  });

  test("UI-T05 R-TRK-5: a set-1 change with history changes only that set", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 2 })] }));
    await trackSession(plan, { at: "2026-10-01T10:00:00.000Z", sets: [[60, 70]] });
    const clone = await modifyPlan(plan, planInput({ exercises: [ex("Bench", { sets: 3 })] }));
    at(NOW);
    const session = await startSession(clone);
    await renderApp(`/workouts/tracking/${clone}`);
    await release(0, 65);
    await storeInOrder(3);
    expect(weights(session)).toEqual([65, 70, 0]);
  });

  test("UI-T05 R-TRK-5 R-SES-RECORD: the cascade writes nothing; each set is written alone when its timer is consumed", async () => {
    const { session } = await tracking();
    const log = recordWrites();
    await release(0, 40);
    expect(setWrites(log)).toEqual([]);
    await skip();
    expect(setWrites(log).map(({ operation }) => operation)).toEqual(["INSERT"]);
    expect(sessionSets(session)).toEqual([[1, 1, 8, 40]]);
  });

  test("UI-T05 R-TRK-5: a second set-1 change and changes to other sets change only that set", async () => {
    const { session } = await tracking();
    await release(0, 40);
    await release(0, 50);
    await nextSet();
    expect(slider(0).props.value).toBe(40);
    await release(0, 60);
    await nextSet();
    expect(slider(0).props.value).toBe(40);
    await storeInOrder(3);
    expect(weights(session)).toEqual([50, 60, 40]);
  });

  test("UI-T05 R-TRK-5: leaving and returning allows a cascade again", async () => {
    at(NOW);
    await createPlan(planInput({ title: "Push", exercises: [ex("Bench", { sets: 2 })] }));
    await renderApp("/");
    await fireEvent.press(screen.getByText("Push"));
    await settle();
    await release(0, 40);
    await release(0, 50);
    await goBack();
    await pressButton(/^Resume Push/);
    await release(0, 60);
    await storeInOrder(2);
    expect(weights(1)).toEqual([60, 60]);
  });
});

describe("typed weights", () => {
  /** The tracking screen of a one-set plan whose set 1 was last done at 80: its slider is 75..85. */
  async function seeded80() {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 1 })] }));
    await trackSession(plan, { at: "2026-10-01T10:00:00.000Z", sets: [[80]] });
    at(NOW);
    const session = await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    expect(slider(0).props).toMatchObject({ minimumValue: 75, maximumValue: 85, step: 0.5 });
    return session;
  }

  test("UI-T06 R-TRK-6: a typed weight inside the range keeps the range", async () => {
    const session = await seeded80();
    await typeWeight(1, "82.5");
    expect(slider(0).props).toMatchObject({ minimumValue: 75, maximumValue: 85, step: 0.5, value: 82.5 });
    await skip();
    expect(weights(session)).toEqual([82.5]);
  });

  test("UI-T06 R-TRK-6: a typed weight outside the range re-centres it", async () => {
    await seeded80();
    await typeWeight(1, "140");
    expect(screen.getByLabelText("Type weight for set 1")).toHaveTextContent("140");
    expect(slider(0).props).toMatchObject({ minimumValue: 135, maximumValue: 145, step: 0.5, value: 140 });
  });

  test("UI-T06 R-TRK-5 R-TRK-6: outside the range it cascades only when R-TRK-5 applies", async () => {
    const { session } = await tracking(2);
    await release(0, 40);
    await typeWeight(1, "200");
    expect(slider(0).props).toMatchObject({ minimumValue: 195, maximumValue: 205, step: 0.5 });
    await nextSet();
    expect(slider(0).props).toMatchObject({ minimumValue: 0, maximumValue: 100, step: 1, value: 40 });
    await storeInOrder(2);
    expect(weights(session)).toEqual([200, 40]);
  });

  test("UI-T06 R-TRK-6: a set re-centred without history keeps its exercise's step for the next typed weight", async () => {
    await tracking(1, 2.5);
    await typeWeight(1, "140");
    expect(slider(0).props).toMatchObject({ minimumValue: 115, maximumValue: 165, step: 2.5 });
    await typeWeight(1, "160");
    expect(slider(0).props).toMatchObject({ minimumValue: 115, maximumValue: 165, value: 160 });
  });

  test("UI-T06 R-TRK-6: 0 is accepted, and gives the 0..100 slider in steps of 1", async () => {
    const session = await seeded80();
    await typeWeight(1, "0");
    expect(slider(0).props).toMatchObject({ minimumValue: 0, maximumValue: 100, step: 1, value: 0 });
    await skip();
    expect(weights(session)).toEqual([0]);
  });

  test("UI-T06 R-TRK-6: invalid input writes nothing and keeps the weight", async () => {
    await tracking(1);
    const log = recordWrites();
    await typeWeight(1, "heavy");
    expect(log.writes()).toEqual([]);
    expect(screen.getByLabelText("Type weight for set 1")).toHaveTextContent("0");
  });
});

describe("one set at a time", () => {
  test("UI-T09 R-TRK-2: a block starts on set 1 with the previous arrow disabled, and shows no other set", async () => {
    await tracking(4);
    expect(screen.getByText("Set 1 / 4")).toBeOnTheScreen();
    expect(screen.getByLabelText("Previous set")).toBeDisabled();
    expect(screen.getByLabelText("Next set")).toBeEnabled();
    expect(screen.getAllByRole("adjustable")).toHaveLength(1);
    expect(screen.queryByLabelText("Type weight for set 2")).not.toBeOnTheScreen();
  });

  test("UI-T09 R-TRK-2: the arrows move between sets, and are disabled at the ends", async () => {
    await tracking(4);
    await nextSet();
    expect(screen.getByText("Set 2 / 4")).toBeOnTheScreen();
    expect(screen.getByLabelText("Previous set")).toBeEnabled();
    expect(screen.getByLabelText("Next set")).toBeEnabled();
    await nextSet();
    await nextSet();
    expect(screen.getByText("Set 4 / 4")).toBeOnTheScreen();
    expect(screen.getByLabelText("Next set")).toBeDisabled();
  });

  test("UI-T09 R-TRK-2 R-TRK-8: stepping ahead does not unlock the timer, and the set stays editable", async () => {
    const { session } = await tracking(2);
    await nextSet();
    expect(screen.getByLabelText("Start rest timer")).toBeDisabled();
    expect(screen.getByLabelText("Skip rest timer")).toBeDisabled();
    await fireEvent.press(screen.getByLabelText("More reps for set 2"));
    expect(screen.getByText("9 reps")).toBeOnTheScreen();
    expect(sessionSets(session)).toEqual([]);
  });

  test("UI-T09 R-TRK-2: a block's arrows leave the other blocks and every timer alone", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 2 }), ex("Row", { sets: 2 })] }));
    await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    await nextSet(1);
    expect(screen.getByText("Set 1 / 2")).toBeOnTheScreen();
    expect(screen.getByText("Set 2 / 2")).toBeOnTheScreen();
    expect(screen.getAllByLabelText("Start rest timer").map(isEnabled)).toEqual([true, false]);
  });
});

describe("completed sets", () => {
  test("UI-T10 R-TRK-10: completed sets stay editable no longer: a skipped set ignores its reps, slider and weight label", async () => {
    const { session } = await tracking(2);
    await fireEvent.press(screen.getByLabelText("More reps for set 1"));
    await skip();
    expect(screen.getByText("Set 2 / 2")).toBeOnTheScreen();
    await previousSet();
    expect(screen.getByText("9 reps")).toBeOnTheScreen();
    for (const name of ["More reps for set 1", "Fewer reps for set 1", "Type weight for set 1"]) {
      expect(screen.getByLabelText(name)).toBeDisabled();
      await fireEvent.press(screen.getByLabelText(name));
    }
    expect(screen.queryByLabelText("Weight for set 1")).not.toBeOnTheScreen();
    await release(0, 50);
    expect(screen.getByText("9 reps")).toBeOnTheScreen();
    expect(screen.getByLabelText("Type weight for set 1")).toHaveTextContent("0");
    expect(sessionSets(session)).toEqual([[1, 1, 9, 0]]);
  });

  test("UI-T10 R-SES-RECORD: edits before the timer are not stored, and returning shows the set's seed", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ title: "Push", exercises: [ex("Bench", { sets: 2 })] }));
    await trackSession(plan, { at: "2026-10-01T10:00:00.000Z", sets: [[60, 60]] });
    at(NOW);
    await renderApp("/");
    await fireEvent.press(screen.getByText("Push"));
    await settle();
    await fireEvent.press(screen.getByLabelText("More reps for set 1"));
    await typeWeight(1, "62.5");
    await goBack();
    const session = sql<{ id: number }>("SELECT id FROM Session WHERE ended_at IS NULL")[0].id;
    expect(sessionSets(session)).toEqual([]);
    await pressButton(/^Resume Push/);
    expect(screen.getByText("8 reps")).toBeOnTheScreen();
    expect(screen.getByLabelText("Type weight for set 1")).toHaveTextContent("60");
  });

  test("UI-T10 R-SES-RECORD: skipping stores the set with the shown reps and weight", async () => {
    const { session } = await tracking(2);
    await typeWeight(1, "62.5");
    await skip();
    expect(sessionSets(session)).toEqual([[1, 1, 8, 62.5]]);
  });
});

describe("resume", () => {
  test("UI-T11 R-TRK-1 R-TRK-8: after a restart a block opens on its first unstored set, the stored ones read-only, the next timer startable", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 4 })] }));
    await trackSession(plan, { at: NOW, end: null, sets: [[50, 55]] });
    await renderApp(`/workouts/tracking/${plan}`);
    expect(screen.getByText("Set 3 / 4")).toBeOnTheScreen();
    expect(screen.getByLabelText("Start rest timer")).toBeEnabled();
    await previousSet();
    expect(screen.getByLabelText("Type weight for set 2")).toHaveTextContent("55");
    expect(screen.getByLabelText("More reps for set 2")).toBeDisabled();
    expect(screen.getByLabelText("Done")).toBeOnTheScreen();
  });

  test("UI-T11 R-TRK-1: with the first exercise stored, its block shows its last set read-only, and the second starts on set 1 with its timer startable", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 2 }), ex("Row", { sets: 3 })] }));
    await trackSession(plan, { at: NOW, end: null, sets: [[50, 55]] });
    await renderApp(`/workouts/tracking/${plan}`);
    expect(screen.getByText("Set 2 / 2")).toBeOnTheScreen();
    expect(screen.getByText("Set 1 / 3")).toBeOnTheScreen();
    expect(screen.getByLabelText("More reps for set 2")).toBeDisabled();
    expect(screen.getByLabelText("Start rest timer")).toBeEnabled();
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

describe("feedback once the exercise is done", () => {
  /** Bench 2 sets (rest 60 s), then Row 1 set, on the tracking screen. */
  async function twoExercises() {
    at(NOW);
    const plan = await createPlan(
      planInput({ title: "Push", exercises: [ex("Bench", { sets: 2, restSecs: 60 }), ex("Row", { sets: 1 })] }),
    );
    const session = await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    return { plan, session };
  }
  const fields = () => screen.getAllByPlaceholderText("Feedback");

  test("UI-T12 R-TRK-13: skipping an exercise's last timer makes its feedback view-only, without a clear button, and records the text typed but never submitted; the other stays editable", async () => {
    const { session } = await twoExercises();
    await fireEvent.changeText(fields()[0], "solid");
    await skip(0);
    expect(fields()[0].props.editable).toBe(true);
    expect(screen.getByLabelText("Clear feedback for Bench")).toBeOnTheScreen();
    await skip(0);
    expect(fields()[0].props.editable).toBe(false);
    expect(fields()[0].props.value).toBe("solid");
    expect(sessionFeedback(session)).toEqual(["solid", null]);
    expect(screen.queryByLabelText("Clear feedback for Bench")).not.toBeOnTheScreen();
    expect(fields()[1].props.editable).toBe(true);
    expect(screen.getByLabelText("Clear feedback for Row")).toBeOnTheScreen();
  });

  test("UI-T12 R-TRK-13: text typed while the last timer runs is recorded when it reaches zero", async () => {
    const { session } = await twoExercises();
    await skip(0);
    await fireEvent.press(screen.getAllByLabelText("Start rest timer")[0]);
    await fireEvent.changeText(fields()[0], "last set was hard");
    expect(sessionFeedback(session)).toEqual([null, null]);
    await advance(60_000 + 250);
    expect(screen.getByLabelText("Stop alarm")).toBeOnTheScreen();
    expect(sessionFeedback(session)).toEqual(["last set was hard", null]);
    expect(fields()[0].props.editable).toBe(false);
    await fireEvent.press(screen.getByLabelText("Stop alarm"));
  });

  test("UI-T15 R-TRK-13: un-recording an exercise's last set unlocks its feedback, which records again when that set is consumed again", async () => {
    const { session } = await twoExercises();
    await skip(0);
    await skip(0);
    expect(fields()[0].props.editable).toBe(false);
    await holdAndRelease(screen.getByRole("button", { name: "Skipped" }));
    expect(fields()[0].props.editable).toBe(true);
    expect(screen.getByLabelText("Clear feedback for Bench")).toBeOnTheScreen();
    await fireEvent.changeText(fields()[0], "typo");
    await fireEvent.press(screen.getByLabelText("Clear feedback for Bench"));
    expect(fields()[0].props.value).toBe("");
    await fireEvent.changeText(fields()[0], "redone");
    await skip(0);
    expect(fields()[0].props.editable).toBe(false);
    expect(sessionFeedback(session)).toEqual(["redone", null]);
  });

  test("UI-T12 R-TRK-13 R-TRK-12: resuming with a fully recorded exercise shows its feedback view-only, and writes nothing", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 1 }), ex("Row", { sets: 1 })] }));
    await trackSession(plan, { at: NOW, end: null, sets: [[60]], feedback: ["kept"] });
    const log = recordWrites();
    await renderApp(`/workouts/tracking/${plan}`);
    expect(fields()[0].props.value).toBe("kept");
    expect(fields()[0].props.editable).toBe(false);
    expect(screen.queryByLabelText("Clear feedback for Bench")).not.toBeOnTheScreen();
    expect(fields()[1].props.editable).toBe(true);
    expect(log.writes()).toEqual([]);
  });
});

describe("ending a feedback edit", () => {
  const field = () => screen.getAllByPlaceholderText("Feedback")[0];

  test("UI-T14 R-TRK-13: Enter, a closed keyboard and a lost focus each record the latest text", async () => {
    const hides = new Set<() => void>();
    jest.spyOn(Keyboard, "addListener").mockImplementation(((event: string, handler: () => void) => {
      if (event === "keyboardDidHide") hides.add(handler);
      return { remove: () => hides.delete(handler) };
    }) as unknown as typeof Keyboard.addListener);
    // Blurring natively ends the edit: blur, then endEditing.
    jest.spyOn(TextInput.prototype, "blur").mockImplementation(() => {});
    const endEdit = async () => {
      await fireEvent(field(), "blur");
      await fireEvent(field(), "endEditing");
    };
    try {
      const { session } = await tracking(1);

      // Enter: blurAndSubmit submits and blurs.
      await fireEvent(field(), "focus");
      await fireEvent.changeText(field(), "Felt heavy");
      await fireEvent(field(), "submitEditing");
      await endEdit();
      expect(sessionFeedback(session)).toEqual(["Felt heavy"]);

      // The keyboard closed while focused: the field is blurred.
      await fireEvent(field(), "focus");
      await fireEvent.changeText(field(), "Felt light");
      await act(async () => [...hides].forEach((hide) => hide()));
      expect(TextInput.prototype.blur).toHaveBeenCalledTimes(1);
      await endEdit();
      expect(sessionFeedback(session)).toEqual(["Felt light"]);

      // Focus moved elsewhere.
      await fireEvent(field(), "focus");
      await fireEvent.changeText(field(), "Felt fine");
      await endEdit();
      expect(sessionFeedback(session)).toEqual(["Felt fine"]);
    } finally {
      jest.restoreAllMocks();
    }
  });

  test("UI-T14 R-TRK-13 R-SES-FEEDBACK: a prefilled feedback with a line break shows and stays as it is when not edited", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ title: "Push", exercises: [ex("Bench", { sets: 1 })] }));
    await trackSession(plan, { at: "2026-10-01T10:00:00.000Z", feedback: ["Line one\nLine two"] });
    at(NOW);
    const session = await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    expect(field().props.value).toBe("Line one\nLine two");
    // Recorded as-is from the start (R-SES-FEEDBACK), and still after an edit that changed nothing.
    expect(sessionFeedback(session)).toEqual(["Line one\nLine two"]);
    await fireEvent(field(), "focus");
    await fireEvent(field(), "blur");
    await fireEvent(field(), "endEditing");
    expect(sessionFeedback(session)).toEqual(["Line one\nLine two"]);
  });
});

describe("the RIR target", () => {
  test("UI-T16 R-TRK-3 R-DB-RIR: every set of an exercise shows its plan's 'RIR <n>', open or recorded", async () => {
    at(NOW);
    const plan = await createPlan(
      planInput({ title: "Push", exercises: [ex("Bench", { sets: 3, rir: 1 }), ex("Row", { sets: 1, rir: 4 })] }),
    );
    await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    expect(screen.getByText("RIR 1")).toBeOnTheScreen();
    expect(screen.getByText("RIR 4")).toBeOnTheScreen();
    await fireEvent.press(screen.getAllByLabelText("Skip rest timer")[0]);
    await fireEvent.press(screen.getAllByLabelText("Next set")[0]);
    expect(screen.getAllByText("Set 3 / 3")).toHaveLength(1);
    expect(screen.getByText("RIR 1")).toBeOnTheScreen();
    // Set 1, recorded and read-only, keeps it.
    await fireEvent.press(screen.getAllByLabelText("Previous set")[0]);
    await fireEvent.press(screen.getAllByLabelText("Previous set")[0]);
    expect(screen.getAllByText("Set 1 / 3")).toHaveLength(1);
    // Bench's (the first card's) set 1 is read-only.
    expect(screen.getAllByLabelText("More reps for set 1")[0]).toBeDisabled();
    expect(screen.getByText("RIR 1")).toBeOnTheScreen();
  });
});

describe("a failing write", () => {
  test("UI-T08 R-LAYER-2: a failed set write shows 'Could not save set', and the screen shows the database values again", async () => {
    const { session } = await tracking(1);
    const restore = failOn("SessionSet", "INSERT");
    await fireEvent.press(screen.getByLabelText("More reps for set 1"));
    await skip();
    await expectDialog("Could not save set", "injected");
    await pressDialogButton("OK");
    restore();
    expect(await screen.findByText("8 reps")).toBeOnTheScreen();
    expect(screen.getByLabelText("Skip rest timer")).toBeEnabled();
    expect(sessionSets(session)).toEqual([]);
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
