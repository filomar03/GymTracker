import { act, fireEvent, screen } from "@testing-library/react-native";
import { useState } from "react";
import { Keyboard, TextInput } from "react-native";

import { TrackingExercise, type TrackingExerciseProps } from "@/components/tracking-exercise";
import { renderWithDialogs, slideWeight } from "../../test/render";

function props(overrides: Partial<TrackingExerciseProps> = {}): TrackingExerciseProps {
  const timer = { totalSecs: 90, status: "idle" as const, remainingMs: 0, canAct: true };
  return {
    name: "Bench",
    tips: "Elbows in",
    sets: [
      { setIdx: 1, reps: 8, weight: 60, range: { min: 30, max: 90, step: 0.5 }, timer },
      { setIdx: 2, reps: 8, weight: 60, range: { min: 30, max: 90, step: 0.5 }, timer: { ...timer, canAct: false } },
    ],
    shownSet: 0,
    onShownSetChange: jest.fn(),
    feedback: "",
    onRepsChange: jest.fn(),
    onWeightChange: jest.fn(),
    onTimerStart: jest.fn(),
    onTimerSkip: jest.fn(),
    onTimerStop: jest.fn(),
    onFeedbackChange: jest.fn(),
    onFeedbackCommit: jest.fn(),
    onFeedbackClear: jest.fn(),
    ...overrides,
  };
}

describe("TrackingExercise", () => {
  test("C-S05 R-TRK-2: tips appear once when present", async () => {
    await renderWithDialogs(<TrackingExercise {...props()} />);
    expect(screen.getByText("Bench")).toBeOnTheScreen();
    expect(screen.getAllByText("Elbows in")).toHaveLength(1);
  });

  test.each([null, undefined, ""])("C-S05 R-TRK-2: tips of %p show nothing", async (tips) => {
    await renderWithDialogs(<TrackingExercise {...props({ tips })} />);
    expect(screen.queryByText("Elbows in")).not.toBeOnTheScreen();
    expect(screen.getByText("Bench")).toBeOnTheScreen();
  });

  test("C-S05 R-TRK-7: the shown set has its timer, and its callbacks report the set's index", async () => {
    const onRepsChange = jest.fn();
    const onWeightChange = jest.fn();
    const onTimerStart = jest.fn();
    const onTimerSkip = jest.fn();
    const handlers = { onRepsChange, onWeightChange, onTimerStart, onTimerSkip };
    await renderWithDialogs(<TrackingExercise {...props(handlers)} />);
    expect(screen.getAllByLabelText("Start rest timer")).toHaveLength(1);
    await fireEvent.press(screen.getByLabelText("Start rest timer"));
    expect(onTimerStart).toHaveBeenCalledWith(0);
    await fireEvent.press(screen.getByLabelText("Skip rest timer"));
    expect(onTimerSkip).toHaveBeenCalledWith(0);

    await renderWithDialogs(<TrackingExercise {...props({ ...handlers, shownSet: 1 })} />);
    await fireEvent.press(screen.getByLabelText("More reps for set 2"));
    expect(onRepsChange).toHaveBeenCalledWith(1, 9);
    await slideWeight(0, 65);
    expect(onWeightChange).toHaveBeenCalledWith(1, 65);
  });

  test("C-S05 R-TRK-13: typing calls onFeedbackChange, and ending the edit calls onFeedbackCommit", async () => {
    const onFeedbackChange = jest.fn();
    const onFeedbackCommit = jest.fn();
    await renderWithDialogs(<TrackingExercise {...props({ onFeedbackChange, onFeedbackCommit })} />);
    const input = screen.getByPlaceholderText("Feedback");
    await fireEvent.changeText(input, "Heavy");
    expect(onFeedbackChange).toHaveBeenCalledWith("Heavy");
    expect(onFeedbackCommit).not.toHaveBeenCalled();
    await fireEvent(input, "endEditing");
    expect(onFeedbackCommit).toHaveBeenCalledTimes(1);
  });

  test("C-S05 R-TRK-13: Enter and closing the keyboard each end the edit once; a closed keyboard while not focused does nothing; the listener goes on blur and unmount", async () => {
    const onFeedbackCommit = jest.fn();
    // The keyboard-hide listeners the card holds, as the native emitter would.
    const hides = new Set<() => void>();
    jest.spyOn(Keyboard, "addListener").mockImplementation(((event: string, handler: () => void) => {
      if (event === "keyboardDidHide") hides.add(handler);
      return { remove: () => hides.delete(handler) };
    }) as unknown as typeof Keyboard.addListener);
    const blur = jest.spyOn(TextInput.prototype, "blur");
    const hideKeyboard = () => act(async () => [...hides].forEach((hide) => hide()));
    try {
      const view = await renderWithDialogs(<TrackingExercise {...props({ onFeedbackCommit })} />);
      const input = screen.getByPlaceholderText("Feedback");
      expect(input.props.submitBehavior).toBe("blurAndSubmit");
      expect(input.props.returnKeyType).toBe("done");
      expect(input.props.multiline).toBe(true);

      // Not focused: closing the keyboard concerns another field.
      await hideKeyboard();
      expect(blur).not.toHaveBeenCalled();
      expect(onFeedbackCommit).not.toHaveBeenCalled();

      // Focused, then the keyboard closes: the field is blurred, which ends the edit once.
      await fireEvent(input, "focus");
      expect(hides.size).toBe(1);
      await hideKeyboard();
      expect(blur).toHaveBeenCalledTimes(1);
      await fireEvent(input, "blur");
      await fireEvent(input, "endEditing");
      expect(onFeedbackCommit).toHaveBeenCalledTimes(1);
      expect(hides.size).toBe(0);

      // Enter submits and blurs natively (blurAndSubmit): one more record, not two.
      await fireEvent(input, "focus");
      await fireEvent(input, "submitEditing");
      expect(onFeedbackCommit).toHaveBeenCalledTimes(1);
      await fireEvent(input, "blur");
      await fireEvent(input, "endEditing");
      expect(onFeedbackCommit).toHaveBeenCalledTimes(2);

      // Unmounting while focused drops the listener.
      await fireEvent(input, "focus");
      expect(hides.size).toBe(1);
      await view.unmount();
      expect(hides.size).toBe(0);
    } finally {
      jest.restoreAllMocks();
    }
  });

  test("C-S05 R-TRK-13: Clear is disabled when empty, and otherwise calls onFeedbackClear", async () => {
    const onFeedbackClear = jest.fn();
    await renderWithDialogs(<TrackingExercise {...props({ feedback: "", onFeedbackClear })} />);
    const clear = screen.getByLabelText("Clear feedback for Bench");
    expect(clear).toBeDisabled();
    await fireEvent.press(clear);
    expect(onFeedbackClear).not.toHaveBeenCalled();
  });

  test("C-S05 R-TRK-13: Clear with text calls onFeedbackClear", async () => {
    const onFeedbackClear = jest.fn();
    await renderWithDialogs(<TrackingExercise {...props({ feedback: "text", onFeedbackClear })} />);
    await fireEvent.press(screen.getByLabelText("Clear feedback for Bench"));
    expect(onFeedbackClear).toHaveBeenCalledTimes(1);
  });
});

/** The card with its own shown-set state, as the screen holds it. */
function Navigable(overrides: Partial<TrackingExerciseProps>) {
  const [shownSet, setShownSet] = useState(overrides.shownSet ?? 0);
  return <TrackingExercise {...props(overrides)} shownSet={shownSet} onShownSetChange={setShownSet} />;
}

describe("TrackingExercise sets", () => {
  const range = { min: 30, max: 90, step: 0.5 };
  const four = [1, 2, 3, 4].map((setIdx) => ({ setIdx, reps: 8, weight: 60 + setIdx, range }));
  const shownWeight = () => screen.getByLabelText(/^Type weight for set \d$/);

  test("C-S08 R-TRK-2: the card shows one set, with a 'Set k / n' header, the previous arrow disabled on set 1", async () => {
    await renderWithDialogs(<Navigable sets={four} />);
    expect(screen.getByText("Set 1 / 4")).toBeOnTheScreen();
    expect(screen.getAllByRole("adjustable")).toHaveLength(1);
    expect(shownWeight()).toHaveTextContent("61");
    expect(screen.getByLabelText("Previous set")).toBeDisabled();
    expect(screen.getByLabelText("Next set")).toBeEnabled();
  });

  test("C-S08 R-TRK-2: the arrows move between sets, and the next arrow is disabled on the last set", async () => {
    await renderWithDialogs(<Navigable sets={four} />);
    await fireEvent.press(screen.getByLabelText("Next set"));
    expect(screen.getByText("Set 2 / 4")).toBeOnTheScreen();
    expect(screen.getByLabelText("Type weight for set 2")).toHaveTextContent("62");
    expect(screen.getByLabelText("Previous set")).toBeEnabled();
    expect(screen.getByLabelText("Next set")).toBeEnabled();
    await fireEvent.press(screen.getByLabelText("Next set"));
    await fireEvent.press(screen.getByLabelText("Next set"));
    expect(screen.getByText("Set 4 / 4")).toBeOnTheScreen();
    expect(screen.getByLabelText("Next set")).toBeDisabled();
    await fireEvent.press(screen.getByLabelText("Next set"));
    expect(screen.getByText("Set 4 / 4")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("Previous set"));
    expect(screen.getByText("Set 3 / 4")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Type weight for set 4")).not.toBeOnTheScreen();
  });

  test("C-S08 R-TRK-2: an arrow asks for the neighbouring set, and the feedback field stays below", async () => {
    const onShownSetChange = jest.fn();
    await renderWithDialogs(<TrackingExercise {...props({ sets: four, shownSet: 2, onShownSetChange })} />);
    await fireEvent.press(screen.getByLabelText("Next set"));
    expect(onShownSetChange).toHaveBeenLastCalledWith(3);
    await fireEvent.press(screen.getByLabelText("Previous set"));
    expect(onShownSetChange).toHaveBeenLastCalledWith(1);
    expect(screen.getByPlaceholderText("Feedback")).toBeOnTheScreen();
  });

  test("C-S08 R-TRK-10: a read-only set reaches its row", async () => {
    await renderWithDialogs(<Navigable sets={four.map((set, i) => ({ ...set, readOnly: i === 0 }))} />);
    expect(screen.getByLabelText("More reps for set 1")).toBeDisabled();
    await fireEvent.press(screen.getByLabelText("Next set"));
    expect(screen.getByLabelText("More reps for set 2")).toBeEnabled();
  });

  test("C-S08 R-TRK-2: a single set has both arrows disabled", async () => {
    await renderWithDialogs(<Navigable sets={four.slice(0, 1)} />);
    expect(screen.getByText("Set 1 / 1")).toBeOnTheScreen();
    expect(screen.getByLabelText("Previous set")).toBeDisabled();
    expect(screen.getByLabelText("Next set")).toBeDisabled();
  });
});
