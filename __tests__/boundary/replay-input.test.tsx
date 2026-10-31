import { fireEvent, screen } from "@testing-library/react-native";

import { createPlan } from "@/services/workout";

import { recordWrites } from "../../test/db";
import { ex, planInput, sessionFeedback, sessionSets, trackSession } from "../../test/factories";
import { expectDialog, pressDialogButton, renderApp } from "../../test/render";

const START = "2026-10-21T10:00:00.000Z";

interface SessionShape {
  weight?: number;
  feedback?: string | null;
}

/** The session detail of a one-set session, in edit mode. Returns its id. */
async function editSession({ weight = 62.123, feedback }: SessionShape = {}): Promise<number> {
  const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 1 })] }));
  const session = await trackSession(plan, { at: START, sets: [[{ reps: 8, weight }]], feedback: [feedback] });
  await renderApp(`/progress/session/${session}?startedAt=${START}`);
  await fireEvent.press(screen.getByLabelText("Edit"));
  return session;
}

const save = () => fireEvent.press(screen.getByLabelText("Save"));
const repsInput = () => screen.getByLabelText("Reps for set 1 of Bench");
const weightInput = () => screen.getByLabelText("Weight for set 1 of Bench");
const feedbackInput = () => screen.getByLabelText("Feedback for Bench");

describe("Replay edit", () => {
  test.each(["", " ", "1.5", "-1", "abc"])("B-13 R-SESS-4: reps of %j show 'Invalid value' with the exact message, and nothing is written", async (text) => {
    await editSession();
    const log = recordWrites();
    await fireEvent.changeText(repsInput(), text);
    await save();
    await expectDialog("Invalid value", "Bench, set 1: reps must be a whole number of at least 0.");
    await pressDialogButton("OK");
    expect(log.writes()).toEqual([]);
    expect(screen.getByLabelText("Save")).toBeOnTheScreen();
  });

  test.each([
    ["1e1", 10],
    ["0x5", 5],
    ["+5", 5],
    [" 5 ", 5],
  ])("B-14 SG-13: reps of %j are accepted as %d", async (text, reps) => {
    const session = await editSession();
    await fireEvent.changeText(repsInput(), text);
    await save();
    expect(sessionSets(session)[0][2]).toBe(reps);
  });

  test("B-15 R-SESS-4: a weight of '1,5' is stored as 1.5", async () => {
    const session = await editSession();
    await fireEvent.changeText(weightInput(), "1,5");
    await save();
    expect(sessionSets(session)[0][3]).toBe(1.5);
  });

  test("B-15 R-SESS-4: a weight of '62.5 kg' is invalid", async () => {
    await editSession();
    const log = recordWrites();
    await fireEvent.changeText(weightInput(), "62.5 kg");
    await save();
    await expectDialog("Invalid value", "Bench, set 1: weight must be a number of at least 0.");
    await pressDialogButton("OK");
    expect(log.writes()).toEqual([]);
  });

  test("B-15 R-SESS-4: an untouched 62.123 is not reported as a change", async () => {
    await editSession({ weight: 62.123 });
    const log = recordWrites();
    await save();
    expect(log.writes()).toEqual([]);
    expect(screen.getByLabelText("Edit")).toBeOnTheScreen();
  });

  test("B-16 R-SESS-4 R-SES-RECORD: whitespace feedback becomes NULL", async () => {
    const session = await editSession({ feedback: "old" });
    await fireEvent.changeText(feedbackInput(), "   ");
    await save();
    expect(sessionFeedback(session)).toEqual([null]);
  });

  test("B-16 R-SESS-4: an unchanged NULL is not reported", async () => {
    await editSession({ feedback: null });
    const log = recordWrites();
    await save();
    expect(log.writes()).toEqual([]);
  });

  test("B-16 R-SESS-4: text with surrounding spaces is stored verbatim", async () => {
    const session = await editSession();
    await fireEvent.changeText(feedbackInput(), "  spaced  ");
    await save();
    expect(sessionFeedback(session)).toEqual(["  spaced  "]);
  });
});
