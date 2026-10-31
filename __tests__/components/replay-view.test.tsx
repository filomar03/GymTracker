import { fireEvent, screen } from "@testing-library/react-native";

import { ReplayView, type ReplayChanges } from "@/components/replay-view";
import { Colors } from "@/constants/theme";
import type { SessionReplay } from "@/services/types";

import { expectDialog, pressDialogButton, renderWithDialogs } from "../../test/render";

const replay: SessionReplay = {
  planId: 1,
  workoutTitle: "Push",
  exercises: [
    {
      exerciseId: 1,
      name: "Bench",
      feedback: "Felt strong",
      sets: [
        { setIdx: 1, reps: 8, weight: 62.5 },
        { setIdx: 2, reps: 0, weight: 0 },
        { setIdx: 3, reps: 5, weight: 62.125 },
      ],
    },
    { exerciseId: 2, name: "Squat", feedback: null, sets: [{ setIdx: 1, reps: 5, weight: 100 }] },
  ],
};

async function renderReplay(onSave: (changes: ReplayChanges) => void = jest.fn(), onDelete = jest.fn()) {
  await renderWithDialogs(<ReplayView replay={replay} onSave={onSave} onDelete={onDelete} />);
  return { onSave, onDelete };
}

const edit = () => fireEvent.press(screen.getByLabelText("Edit"));
const save = () => fireEvent.press(screen.getByLabelText("Save"));
const reps = (set: number, name = "Bench") => screen.getByLabelText(`Reps for set ${set} of ${name}`);
const weight = (set: number, name = "Bench") => screen.getByLabelText(`Weight for set ${set} of ${name}`);

describe("ReplayView read-only", () => {
  test("C-R01 R-SESS-2: lines read 'Set 1 · 8 reps · 62.5 kg', with 0 kg for 0 and up to 3 decimals", async () => {
    await renderReplay();
    expect(screen.getByText("Set 1 · 8 reps · 62.5 kg")).toBeOnTheScreen();
    expect(screen.getByText("Set 2 · 0 reps · 0 kg")).toBeOnTheScreen();
    expect(screen.getByText("Set 3 · 5 reps · 62.125 kg")).toBeOnTheScreen();
  });

  test("C-R01 R-SESS-2: feedback appears only when non-empty", async () => {
    await renderReplay();
    expect(screen.getAllByText("Felt strong")).toHaveLength(1);
    expect(screen.getAllByText(/^Set /)).toHaveLength(4);
    expect(screen.queryByPlaceholderText("Feedback")).not.toBeOnTheScreen();
  });

  test("C-R06 R-SESS-6: Delete sits left of Edit in the destructive colour, only while read-only", async () => {
    const { onDelete } = await renderReplay();
    const buttons = screen.getAllByLabelText(/^(Delete|Edit)$/).map((node) => node.props.accessibilityLabel);
    expect(buttons).toEqual(["Delete", "Edit"]);
    expect(screen.getByText("Delete")).toHaveStyle({ color: Colors.light.destructive });
    await fireEvent.press(screen.getByLabelText("Delete"));
    expect(onDelete).toHaveBeenCalledTimes(1);
    await edit();
    expect(screen.queryByLabelText("Delete")).not.toBeOnTheScreen();
  });
});

describe("ReplayView editing", () => {
  test("C-R02 R-SESS-2: edit shows inputs labelled in kg", async () => {
    await renderReplay();
    await edit();
    expect(reps(1).props.value).toBe("8");
    expect(weight(1).props.value).toBe("62.5");
    expect(screen.getAllByText("kg")).toHaveLength(4);
    expect(screen.getByLabelText("Feedback for Bench").props.value).toBe("Felt strong");
  });

  test("C-R02 R-SESS-4: the steppers floor at 0", async () => {
    await renderReplay();
    await edit();
    await fireEvent.press(screen.getByLabelText("More reps for set 1 of Bench"));
    expect(reps(1).props.value).toBe("9");
    await fireEvent.press(screen.getByLabelText("Fewer reps for set 2 of Bench"));
    expect(reps(2).props.value).toBe("0");
  });

  test("C-R02 R-SESS-4: - on invalid reps text gives 0", async () => {
    await renderReplay();
    await edit();
    await fireEvent.changeText(reps(1), "abc");
    await fireEvent.press(screen.getByLabelText("Fewer reps for set 1 of Bench"));
    expect(reps(1).props.value).toBe("0");
  });

  test("C-R03 R-SESS-4: saving an invalid value shows 'Invalid value' with the exact message, stays in edit mode and calls nothing", async () => {
    const { onSave } = await renderReplay();
    await edit();
    await fireEvent.changeText(weight(1, "Squat"), "abc");
    await save();
    await expectDialog("Invalid value", "Squat, set 1: weight must be a number of at least 0.");
    await pressDialogButton("OK");
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Save")).toBeOnTheScreen();
    expect(weight(1, "Squat").props.value).toBe("abc");
  });

  test("C-R04 R-SESS-4: a valid edit calls onSave with only the changed values and returns to read-only", async () => {
    const { onSave } = await renderReplay();
    await edit();
    await fireEvent.changeText(reps(1), "9");
    await fireEvent.changeText(weight(1, "Squat"), "105");
    await fireEvent.changeText(screen.getByLabelText("Feedback for Squat"), "Deep");
    await save();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith({
      sets: [
        { exercise: 0, setIdx: 1, reps: 9 },
        { exercise: 1, setIdx: 1, weight: 105 },
      ],
      feedback: [{ exercise: 1, text: "Deep" }],
    });
    expect(screen.getByLabelText("Edit")).toBeOnTheScreen();
  });

  test("C-R04 R-SESS-4: onSave throwing shows 'Could not save session' and stays in edit mode", async () => {
    await renderReplay(() => {
      throw new Error("disk full");
    });
    await edit();
    await fireEvent.changeText(reps(1), "9");
    await save();
    await expectDialog("Could not save session", "disk full");
    await pressDialogButton("OK");
    expect(screen.getByLabelText("Save")).toBeOnTheScreen();
    expect(reps(1).props.value).toBe("9");
  });

  test("C-R05 R-SESS-4: Cancel discards the draft", async () => {
    const { onSave } = await renderReplay();
    await edit();
    await fireEvent.changeText(reps(1), "99");
    await fireEvent.press(screen.getByLabelText("Cancel"));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText("Set 1 · 8 reps · 62.5 kg")).toBeOnTheScreen();
    await edit();
    expect(reps(1).props.value).toBe("8");
  });
});
