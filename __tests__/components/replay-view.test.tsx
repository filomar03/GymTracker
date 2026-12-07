import { fireEvent, screen } from "@testing-library/react-native";

import { IconButton } from "@/components/icon-button";
import { ReplayView } from "@/components/replay-view";
import { useReplayEdit } from "@/hooks/use-replay-edit";
import type { ReplayChanges, SessionReplay } from "@/services/types";

import { pickDateTime } from "../../test/pickers";
import { expectDialog, expectNoDialog, pressDialogButton, renderWithDialogs, toastText } from "../../test/render";
import { at } from "../../test/time";

const replay: SessionReplay = {
  planId: 1,
  workoutTitle: "Push",
  startedAt: "2026-10-21T10:00:00.000Z",
  endedAt: "2026-10-21T11:00:00.000Z",
  exercises: [
    {
      exerciseId: 1,
      name: "Bench",
      settings: { sets: 3, reps: 8, rir: 2, restSecs: 90 },
      feedback: "Felt strong",
      sets: [
        { setIdx: 1, reps: 8, weight: 62.5 },
        { setIdx: 2, reps: 0, weight: 0 },
        { setIdx: 3, reps: 5, weight: 62.125 },
      ],
    },
    {
      exerciseId: 2,
      name: "Squat",
      settings: { sets: 1, reps: 5, rir: 2, restSecs: 90 },
      feedback: null,
      sets: [{ setIdx: 1, reps: 5, weight: 100 }],
    },
  ],
};

/**
 * Stands in for the session screen: it holds the edit state and offers Edit,
 * Save, Cancel and Delete as the app bar does (the screen's own wiring is
 * covered by UI-SD21), around the view under test.
 */
function Host({ replay, onSave, onDelete }: { replay: SessionReplay; onSave: (changes: ReplayChanges) => void; onDelete: () => void }) {
  const edit = useReplayEdit(replay, onSave);
  return (
    <>
      {edit.editing ? (
        <>
          <IconButton symbol={{ ios: "xmark", android: "close" }} label="Cancel" onPress={edit.cancel} />
          <IconButton symbol={{ ios: "checkmark", android: "check" }} label="Save" onPress={edit.save} />
        </>
      ) : (
        <>
          <IconButton symbol={{ ios: "trash", android: "delete" }} label="Delete" onPress={onDelete} />
          <IconButton symbol={{ ios: "pencil", android: "edit" }} label="Edit" onPress={edit.start} />
        </>
      )}
      <ReplayView replay={replay} edit={edit} />
    </>
  );
}

async function renderReplay(onSave: (changes: ReplayChanges) => void = jest.fn(), onDelete = jest.fn()) {
  await renderWithDialogs(<Host replay={replay} onSave={onSave} onDelete={onDelete} />);
  return { onSave, onDelete };
}

const edit = () => fireEvent.press(screen.getByLabelText("Edit"));
const save = () => fireEvent.press(screen.getByLabelText("Save"));
const reps = (set: number, name = "Bench") => screen.getByLabelText(`Reps for set ${set} of ${name}`);
const weight = (set: number, name = "Bench") => screen.getByLabelText(`Weight for set ${set} of ${name}`);

describe("ReplayView read-only", () => {
  test("C-R01 R-SESS-2: lines read 'Set 1 · 8 reps · 62.5 kg', up to 3 decimals", async () => {
    await renderReplay();
    expect(screen.getByText("Set 1 · 8 reps · 62.5 kg")).toBeOnTheScreen();
    expect(screen.getByText("Set 3 · 5 reps · 62.125 kg")).toBeOnTheScreen();
  });

  test("C-R01 R-SESS-2: a performed set at 0 kg reads '0 kg'", async () => {
    const bodyweight = { ...replay, exercises: [{ ...replay.exercises[1], sets: [{ setIdx: 1, reps: 12, weight: 0 }] }] };
    await renderWithDialogs(<Host replay={bodyweight} onSave={jest.fn()} onDelete={jest.fn()} />);
    expect(screen.getByText("Set 1 · 12 reps · 0 kg")).toBeOnTheScreen();
  });

  test("C-R12 R-SESS-2: a set with 0 reps reads 'Skipped', without reps or weight; Edit shows its fields and a saved 6 reps shows the normal line", async () => {
    const skipped = { ...replay, exercises: [{ ...replay.exercises[0], sets: [{ setIdx: 2, reps: 0, weight: 60 }] }] };
    const onSave = jest.fn();
    await renderWithDialogs(<Host replay={skipped} onSave={onSave} onDelete={jest.fn()} />);
    expect(screen.getByText("Set 2 · Skipped")).toBeOnTheScreen();
    expect(screen.queryByText(/0 reps|60 kg/)).not.toBeOnTheScreen();
    await edit();
    expect(screen.getByLabelText("Reps for set 2 of Bench").props.value).toBe("0");
    expect(screen.getByLabelText("Weight for set 2 of Bench").props.value).toBe("60");
    await fireEvent.changeText(screen.getByLabelText("Reps for set 2 of Bench"), "6");
    await save();
    expect(onSave).toHaveBeenCalledWith({ sets: [{ exercise: 0, setIdx: 2, reps: 6 }], feedback: [] });
  });

  test("C-R01 R-SESS-2: feedback appears only when non-empty", async () => {
    await renderReplay();
    expect(screen.getAllByText("Felt strong")).toHaveLength(1);
    expect(screen.getAllByText(/^Set /)).toHaveLength(4);
    expect(screen.queryByPlaceholderText("Feedback")).not.toBeOnTheScreen();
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

  const pick = (label: string, iso: string) => pickDateTime(label, new Date(iso));

  test("C-R07 R-SESS-4: the Started and Ended fields only show in edit mode, prefilled with the session's dates", async () => {
    await renderReplay();
    expect(screen.queryByLabelText("Started date")).not.toBeOnTheScreen();
    await edit();
    expect(screen.getByLabelText("Started date")).toHaveTextContent("21 October 2026");
    expect(screen.getByLabelText("Started time")).toHaveTextContent("10:00");
    expect(screen.getByLabelText("Ended date")).toHaveTextContent("21 October 2026");
    expect(screen.getByLabelText("Ended time")).toHaveTextContent("11:00");
  });

  test("C-R07 R-SESS-4: a session in progress shows only the Started field, prefilled with its start", async () => {
    await renderWithDialogs(<Host replay={{ ...replay, endedAt: null }} onSave={jest.fn()} onDelete={jest.fn()} />);
    expect(screen.queryByLabelText("Started date")).not.toBeOnTheScreen();
    await edit();
    expect(screen.getByLabelText("Started date")).toHaveTextContent("21 October 2026");
    expect(screen.getByLabelText("Started time")).toHaveTextContent("10:00");
    expect(screen.queryByLabelText("Ended date")).not.toBeOnTheScreen();
    expect(screen.queryByLabelText("Ended time")).not.toBeOnTheScreen();
  });

  test("C-R08 R-SESS-4: picked dates are saved with the other changes, to the minute", async () => {
    const { onSave } = await renderReplay();
    at("2026-10-30T12:00:00.000Z");
    await edit();
    await pick("Started", "2026-10-20T18:00:40.000Z");
    await pick("Ended", "2026-10-20T19:15:00.000Z");
    await fireEvent.changeText(reps(1), "9");
    await save();
    expect(onSave).toHaveBeenCalledWith({
      sets: [{ exercise: 0, setIdx: 1, reps: 9 }],
      feedback: [],
      startedAt: "2026-10-20T18:00:00.000Z",
      endedAt: "2026-10-20T19:15:00.000Z",
    });
    expect(screen.getByLabelText("Edit")).toBeOnTheScreen();
  });

  test("C-R09 R-SESS-4: a date problem shows a toast, not a dialog, and calls nothing", async () => {
    const { onSave } = await renderReplay();
    at("2026-10-30T12:00:00.000Z");
    await edit();
    await pick("Ended", "2026-10-21T09:00:00.000Z");
    await save();
    expect(toastText()).toBe("A session cannot end before it started.");
    expectNoDialog();
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Save")).toBeOnTheScreen();
  });

  test("C-R09 R-SESS-4: an invalid value is reported first, as a dialog, with the date kept in the draft", async () => {
    await renderReplay();
    at("2026-10-30T12:00:00.000Z");
    await edit();
    await pick("Ended", "2026-10-21T09:00:00.000Z");
    await fireEvent.changeText(reps(1), "abc");
    await save();
    await expectDialog("Invalid value");
    await pressDialogButton("OK");
    expect(toastText()).toBeNull();
    expect(screen.getByLabelText("Ended time")).toHaveTextContent("09:00");
  });

  test("C-R10 R-SESS-4: Cancel discards picked dates", async () => {
    const { onSave } = await renderReplay();
    await edit();
    await pick("Started", "2026-10-20T18:00:00.000Z");
    await fireEvent.press(screen.getByLabelText("Cancel"));
    await edit();
    expect(screen.getByLabelText("Started date")).toHaveTextContent("21 October 2026");
    expect(screen.getByLabelText("Started time")).toHaveTextContent("10:00");
    expect(onSave).not.toHaveBeenCalled();
  });

  test("C-R11 R-SESS-4: a new start of a session in progress is saved alone, and a future one shows a toast and calls nothing", async () => {
    const onSave = jest.fn();
    await renderWithDialogs(<Host replay={{ ...replay, endedAt: null }} onSave={onSave} onDelete={jest.fn()} />);
    at("2026-10-21T12:00:00.000Z");
    await edit();
    await pick("Started", "2026-10-21T12:30:00.000Z");
    await save();
    expect(toastText()).toBe("The start cannot be in the future.");
    expectNoDialog();
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Save")).toBeOnTheScreen();

    await pick("Started", "2026-10-21T09:45:00.000Z");
    await save();
    expect(onSave).toHaveBeenCalledWith({ sets: [], feedback: [], startedAt: "2026-10-21T09:45:00.000Z" });
    expect(screen.getByLabelText("Edit")).toBeOnTheScreen();
  });
});
