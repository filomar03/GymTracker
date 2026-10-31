import { fireEvent, render, screen } from "@testing-library/react-native";

import { TrackingSetRow, type TrackingSetRowProps } from "@/components/tracking-set-row";

import { typeAndSubmit } from "../../test/render";

function props(overrides: Partial<TrackingSetRowProps> = {}): TrackingSetRowProps {
  return {
    setIdx: 2,
    reps: 8,
    weight: 60,
    range: { min: 30, max: 90 },
    onRepsChange: jest.fn(),
    onWeightChange: jest.fn(),
    ...overrides,
  };
}

const slider = () => screen.getByRole("adjustable");
const label = () => screen.getByLabelText("Type weight for set 2");

describe("TrackingSetRow", () => {
  test("C-S01 R-TRK-3: the row shows the set and its reps, and +/- report one more or one less", async () => {
    const onRepsChange = jest.fn();
    await render(<TrackingSetRow {...props({ onRepsChange })} />);
    expect(screen.getByText("Set 2")).toBeOnTheScreen();
    expect(screen.getByText("8 reps")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("More reps for set 2"));
    expect(onRepsChange).toHaveBeenLastCalledWith(9);
    await fireEvent.press(screen.getByLabelText("Fewer reps for set 2"));
    expect(onRepsChange).toHaveBeenLastCalledWith(7);
  });

  test("C-S01 R-TRK-3: 'Fewer reps' is disabled at 0", async () => {
    const onRepsChange = jest.fn();
    await render(<TrackingSetRow {...props({ reps: 0, onRepsChange })} />);
    const fewer = screen.getByLabelText("Fewer reps for set 2");
    expect(fewer).toBeDisabled();
    await fireEvent.press(fewer);
    expect(onRepsChange).not.toHaveBeenCalled();
    expect(screen.getByLabelText("More reps for set 2")).toBeEnabled();
  });

  test("C-S02 R-TRK-4: the slider has the range, step 0.5 and the weight as its value", async () => {
    await render(<TrackingSetRow {...props()} />);
    expect(slider().props).toMatchObject({ minimumValue: 30, maximumValue: 90, step: 0.5, value: 60 });
  });

  test.each([
    [10, 30],
    [100, 90],
    [NaN, 30],
    [Infinity, 30],
  ])("C-S02 R-TRK-4: a weight of %d puts the slider at %d", async (weight, value) => {
    await render(<TrackingSetRow {...props({ weight })} />);
    expect(slider().props.value).toBe(value);
  });

  test("C-S03 R-TRK-4 R-CMP-SLIDER: while sliding the label shows the live value, and on release onWeightChange runs exactly once", async () => {
    const onWeightChange = jest.fn();
    await render(<TrackingSetRow {...props({ onWeightChange })} />);
    await fireEvent(slider(), "valueChange", 61.5);
    await fireEvent(slider(), "valueChange", 62.5);
    expect(label()).toHaveTextContent("62.5");
    expect(onWeightChange).not.toHaveBeenCalled();
    await fireEvent(slider(), "slidingComplete", 62.5);
    expect(onWeightChange).toHaveBeenCalledTimes(1);
    expect(onWeightChange).toHaveBeenCalledWith(62.5);
    // Until the parent stores it, the label is back on the prop.
    expect(label()).toHaveTextContent("60");
  });

  test("C-S04 R-TRK-6: tapping the label opens an input prefilled with the formatted weight", async () => {
    await render(<TrackingSetRow {...props({ weight: 62.125 })} />);
    await fireEvent.press(label());
    expect(screen.getByLabelText("Weight for set 2").props.value).toBe("62.125");
  });

  test("C-S04 R-TRK-6: submit plus blur reports a valid value once", async () => {
    const onWeightChange = jest.fn();
    await render(<TrackingSetRow {...props({ onWeightChange })} />);
    await fireEvent.press(label());
    const input = screen.getByLabelText("Weight for set 2");
    await typeAndSubmit(input, "72,5");
    await fireEvent(input, "blur");
    expect(onWeightChange).toHaveBeenCalledTimes(1);
    expect(onWeightChange).toHaveBeenCalledWith(72.5);
    expect(screen.queryByLabelText("Weight for set 2")).not.toBeOnTheScreen();
  });

  test("C-S04 R-TRK-6: blur alone reports the value", async () => {
    const onWeightChange = jest.fn();
    await render(<TrackingSetRow {...props({ onWeightChange })} />);
    await fireEvent.press(label());
    const input = screen.getByLabelText("Weight for set 2");
    await fireEvent.changeText(input, "70");
    await fireEvent(input, "blur");
    expect(onWeightChange).toHaveBeenCalledWith(70);
  });

  test("C-S04 R-TRK-6: invalid input reports nothing and restores the label", async () => {
    const onWeightChange = jest.fn();
    await render(<TrackingSetRow {...props({ onWeightChange })} />);
    await fireEvent.press(label());
    await typeAndSubmit(screen.getByLabelText("Weight for set 2"), "heavy");
    expect(onWeightChange).not.toHaveBeenCalled();
    expect(label()).toHaveTextContent("60");
  });
});
