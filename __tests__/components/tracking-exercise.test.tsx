import { fireEvent, render, screen } from "@testing-library/react-native";

import { TrackingExercise, type TrackingExerciseProps } from "@/components/tracking-exercise";

function props(overrides: Partial<TrackingExerciseProps> = {}): TrackingExerciseProps {
  const timer = { totalSecs: 90, status: "idle" as const, remainingMs: 0, canAct: true };
  return {
    name: "Bench",
    tips: "Elbows in",
    sets: [
      { setIdx: 1, reps: 8, weight: 60, range: { min: 30, max: 90 }, timer },
      { setIdx: 2, reps: 8, weight: 60, range: { min: 30, max: 90 }, timer: { ...timer, canAct: false } },
    ],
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
    await render(<TrackingExercise {...props()} />);
    expect(screen.getByText("Bench")).toBeOnTheScreen();
    expect(screen.getAllByText("Elbows in")).toHaveLength(1);
  });

  test.each([null, undefined, ""])("C-S05 R-TRK-2: tips of %p show nothing", async (tips) => {
    await render(<TrackingExercise {...props({ tips })} />);
    expect(screen.queryByText("Elbows in")).not.toBeOnTheScreen();
    expect(screen.getByText("Bench")).toBeOnTheScreen();
  });

  test("C-S05 R-TRK-7: a timer follows every set, and its callbacks report the set's index", async () => {
    const onRepsChange = jest.fn();
    const onWeightChange = jest.fn();
    const onTimerStart = jest.fn();
    const onTimerSkip = jest.fn();
    await render(<TrackingExercise {...props({ onRepsChange, onWeightChange, onTimerStart, onTimerSkip })} />);
    expect(screen.getAllByLabelText("Start rest timer")).toHaveLength(2);
    await fireEvent.press(screen.getAllByLabelText("Start rest timer")[0]);
    expect(onTimerStart).toHaveBeenCalledWith(0);
    await fireEvent.press(screen.getAllByLabelText("Skip rest timer")[0]);
    expect(onTimerSkip).toHaveBeenCalledWith(0);
    await fireEvent.press(screen.getByLabelText("More reps for set 2"));
    expect(onRepsChange).toHaveBeenCalledWith(1, 9);
    await fireEvent(screen.getAllByRole("adjustable")[1], "slidingComplete", 65);
    expect(onWeightChange).toHaveBeenCalledWith(1, 65);
  });

  test("C-S05 R-TRK-13: typing calls onFeedbackChange, and ending the edit calls onFeedbackCommit", async () => {
    const onFeedbackChange = jest.fn();
    const onFeedbackCommit = jest.fn();
    await render(<TrackingExercise {...props({ onFeedbackChange, onFeedbackCommit })} />);
    const input = screen.getByPlaceholderText("Feedback");
    await fireEvent.changeText(input, "Heavy");
    expect(onFeedbackChange).toHaveBeenCalledWith("Heavy");
    expect(onFeedbackCommit).not.toHaveBeenCalled();
    await fireEvent(input, "endEditing");
    expect(onFeedbackCommit).toHaveBeenCalledTimes(1);
  });

  test("C-S05 R-TRK-13: Clear is disabled when empty, and otherwise calls onFeedbackClear", async () => {
    const onFeedbackClear = jest.fn();
    await render(<TrackingExercise {...props({ feedback: "", onFeedbackClear })} />);
    const clear = screen.getByLabelText("Clear feedback for Bench");
    expect(clear).toBeDisabled();
    await fireEvent.press(clear);
    expect(onFeedbackClear).not.toHaveBeenCalled();
  });

  test("C-S05 R-TRK-13: Clear with text calls onFeedbackClear", async () => {
    const onFeedbackClear = jest.fn();
    await render(<TrackingExercise {...props({ feedback: "text", onFeedbackClear })} />);
    await fireEvent.press(screen.getByLabelText("Clear feedback for Bench"));
    expect(onFeedbackClear).toHaveBeenCalledTimes(1);
  });
});
