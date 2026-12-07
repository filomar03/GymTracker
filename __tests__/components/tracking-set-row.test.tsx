import { act, fireEvent, screen, within } from "@testing-library/react-native";
import { useState } from "react";
import { StyleSheet } from "react-native";
import type { TestInstance } from "test-renderer";

import { Accent, Colors, Radius } from "@/constants/theme";
import {
  SLIDER_HEIGHT,
  SLIDER_THUMB_SIZE,
  SLIDER_TRACK_INSET,
  TrackingSetRow,
  type TrackingSetRowProps,
} from "@/components/tracking-set-row";
import { sliderXOf } from "@/utils/slider";

import { dragWeight, fireNativeSlider, renderWithDialogs, SLIDER_WIDTH, typeAndSubmit } from "../../test/render";

function props(overrides: Partial<TrackingSetRowProps> = {}): TrackingSetRowProps {
  return {
    setIdx: 2,
    reps: 8,
    weight: 60,
    range: { min: 30, max: 90, step: 0.5 },
    onRepsChange: jest.fn(),
    onWeightChange: jest.fn(),
    ...overrides,
  };
}

const slider = () => screen.getByRole("adjustable");
const label = () => screen.getByLabelText("Type weight for set 2");
const drawnTrack = () => StyleSheet.flatten(screen.getByTestId("weight-slider-track").props.style);
const drawnFill = () => StyleSheet.flatten(screen.getByTestId("weight-slider-fill").props.style);

describe("TrackingSetRow", () => {
  test("C-S01 R-TRK-3: the row shows its reps, and +/- report one more or one less", async () => {
    const onRepsChange = jest.fn();
    await renderWithDialogs(<TrackingSetRow {...props({ onRepsChange })} />);
    expect(screen.queryByText("Set 2")).not.toBeOnTheScreen();
    expect(screen.getByText("8 reps")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("More reps for set 2"));
    expect(onRepsChange).toHaveBeenLastCalledWith(9);
    await fireEvent.press(screen.getByLabelText("Fewer reps for set 2"));
    expect(onRepsChange).toHaveBeenLastCalledWith(7);
  });

  test("C-S01 R-TRK-3: 'Fewer reps' is disabled at 0", async () => {
    const onRepsChange = jest.fn();
    await renderWithDialogs(<TrackingSetRow {...props({ reps: 0, onRepsChange })} />);
    const fewer = screen.getByLabelText("Fewer reps for set 2");
    expect(fewer).toBeDisabled();
    await fireEvent.press(fewer);
    expect(onRepsChange).not.toHaveBeenCalled();
    expect(screen.getByLabelText("More reps for set 2")).toBeEnabled();
  });

  test("C-S02 R-TRK-4: the slider has the range, its step and the weight as its value", async () => {
    await renderWithDialogs(<TrackingSetRow {...props()} />);
    expect(slider().props).toMatchObject({ minimumValue: 30, maximumValue: 90, step: 0.5, value: 60 });
  });

  test("C-S06 R-CMP-SLIDER: the thumb is larger than the default (SLIDER_THUMB_SIZE), and the drag area is the whole SLIDER_HEIGHT box around the slider, which itself takes no touches", async () => {
    await renderWithDialogs(<TrackingSetRow {...props()} />);
    expect(slider().props.thumbSize).toBe(SLIDER_THUMB_SIZE);
    const detector = (() => {
      let node: TestInstance | null = slider().parent;
      while (node && !node.props.handlerTags) node = node.parent;
      return node as TestInstance;
    })();
    const box = detector.children[0] as TestInstance;
    expect(StyleSheet.flatten(box.props.style)).toMatchObject({ height: SLIDER_HEIGHT });
    // The native slider's wrapper, after the drawn track and fill, takes no touches either.
    expect(box.children.map((child) => (child as TestInstance).props.pointerEvents)).toEqual(["none", "none", "none"]);
    expect(screen.queryAllByRole("adjustable")).toEqual([slider()]);
  });

  test("C-S06 R-CMP-SLIDER: a drag started away from the thumb follows the finger in the range's steps, clamped to the track", async () => {
    const onWeightChange = jest.fn();
    await renderWithDialogs(<TrackingSetRow {...props({ range: { min: 35, max: 85, step: 2.5 }, onWeightChange })} />);
    const drag = await dragWeight();
    await drag.to(40);
    expect(label()).toHaveTextContent("40");
    // 1 dp past the middle of the track still snaps to the middle step.
    await drag.to({ x: SLIDER_WIDTH / 2 + 1 });
    expect(label()).toHaveTextContent("60");
    await drag.to({ x: -50 });
    expect(label()).toHaveTextContent("35");
    await drag.to({ x: SLIDER_WIDTH + 50 });
    expect(label()).toHaveTextContent("85");
    await drag.end();
    expect(onWeightChange).toHaveBeenCalledTimes(1);
    expect(onWeightChange).toHaveBeenCalledWith(85);
  });

  test("C-S06 R-CMP-SLIDER: a cancelled drag records nothing and shows the stored weight again", async () => {
    const onWeightChange = jest.fn();
    await renderWithDialogs(<TrackingSetRow {...props({ onWeightChange })} />);
    const drag = await dragWeight();
    await drag.to(80);
    expect(label()).toHaveTextContent("80");
    await drag.cancel();
    expect(onWeightChange).not.toHaveBeenCalled();
    expect(label()).toHaveTextContent("60");
    expect(slider().props.value).toBe(60);
  });

  test("C-S06 R-CMP-SLIDER: the native control's own adjustments (accessibility) still show live and record on release", async () => {
    const onWeightChange = jest.fn();
    await renderWithDialogs(<TrackingSetRow {...props({ onWeightChange })} />);
    await fireNativeSlider(0, "valueChange", 60.5);
    expect(label()).toHaveTextContent("60.5");
    await fireNativeSlider(0, "slidingComplete", 61);
    expect(onWeightChange).toHaveBeenCalledWith(61);
  });

  test("C-S02 R-TRK-4: the slider step is the range's, not a fixed 0.5", async () => {
    await renderWithDialogs(<TrackingSetRow {...props({ range: { min: 35, max: 85, step: 2.5 } })} />);
    expect(slider().props).toMatchObject({ minimumValue: 35, maximumValue: 85, step: 2.5 });
  });

  test.each([
    [10, 30],
    [100, 90],
    [NaN, 30],
    [Infinity, 30],
  ])("C-S02 R-TRK-4: a weight of %d puts the slider at %d", async (weight, value) => {
    await renderWithDialogs(<TrackingSetRow {...props({ weight })} />);
    expect(slider().props.value).toBe(value);
  });

  test("C-S03 R-TRK-4 R-CMP-SLIDER: while sliding the label shows the live value, and on release onWeightChange runs exactly once", async () => {
    const onWeightChange = jest.fn();
    await renderWithDialogs(<TrackingSetRow {...props({ onWeightChange })} />);
    const drag = await dragWeight();
    await drag.to(61.5);
    await drag.to(62.5);
    expect(label()).toHaveTextContent("62.5");
    expect(slider().props.value).toBe(62.5);
    expect(onWeightChange).not.toHaveBeenCalled();
    await drag.end();
    expect(onWeightChange).toHaveBeenCalledTimes(1);
    expect(onWeightChange).toHaveBeenCalledWith(62.5);
    // Until the parent stores it, the label is back on the prop.
    expect(label()).toHaveTextContent("60");
  });

  test("C-S04 R-TRK-6: tapping the label opens an input prefilled with the formatted weight", async () => {
    await renderWithDialogs(<TrackingSetRow {...props({ weight: 62.125 })} />);
    await fireEvent.press(label());
    expect(screen.getByLabelText("Weight for set 2").props.value).toBe("62.125");
  });

  test("C-S04 R-TRK-6: submit plus blur reports a valid value once", async () => {
    const onWeightChange = jest.fn();
    await renderWithDialogs(<TrackingSetRow {...props({ onWeightChange })} />);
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
    await renderWithDialogs(<TrackingSetRow {...props({ onWeightChange })} />);
    await fireEvent.press(label());
    const input = screen.getByLabelText("Weight for set 2");
    await fireEvent.changeText(input, "70");
    await fireEvent(input, "blur");
    expect(onWeightChange).toHaveBeenCalledWith(70);
  });

  test("C-S04 R-TRK-6: invalid input reports nothing and restores the label", async () => {
    const onWeightChange = jest.fn();
    await renderWithDialogs(<TrackingSetRow {...props({ onWeightChange })} />);
    await fireEvent.press(label());
    await typeAndSubmit(screen.getByLabelText("Weight for set 2"), "heavy");
    expect(onWeightChange).not.toHaveBeenCalled();
    expect(label()).toHaveTextContent("60");
  });

  test("C-S07 R-TRK-10: a read-only row shows its values and ignores the reps buttons, the weight label and the slider, whose thumb and filled track are grey", async () => {
    const onRepsChange = jest.fn();
    const onWeightChange = jest.fn();
    await renderWithDialogs(<TrackingSetRow {...props({ readOnly: true, onRepsChange, onWeightChange })} />);
    expect(screen.getByText("8 reps")).toBeOnTheScreen();
    expect(label()).toHaveTextContent("60");
    for (const name of ["Fewer reps for set 2", "More reps for set 2"]) {
      expect(screen.getByLabelText(name)).toBeDisabled();
      await fireEvent.press(screen.getByLabelText(name));
    }
    expect(label()).toBeDisabled();
    await fireEvent.press(label());
    expect(screen.queryByLabelText("Weight for set 2")).not.toBeOnTheScreen();
    expect(slider().props.disabled).toBe(true);
    expect(slider().props.thumbTintColor).toBe(Colors.light.textSecondary);
    // The native track is hidden; the drawn fill carries the colour.
    expect(slider().props.minimumTrackTintColor).toBe("transparent");
    expect(slider().props.maximumTrackTintColor).toBe("transparent");
    expect(drawnFill().backgroundColor).toBe(Colors.light.textSecondary);
    expect(drawnTrack().backgroundColor).toBe(Colors.light.textSecondary);
    const drag = await dragWeight();
    await drag.to(80);
    expect(label()).toHaveTextContent("60");
    await drag.end();
    expect(onRepsChange).not.toHaveBeenCalled();
    expect(onWeightChange).not.toHaveBeenCalled();
  });

  test("C-S07 R-TRK-10: an editable row still reports reps, typed weights and drags, with an Accent thumb and filled track that grey out once read-only", async () => {
    const onRepsChange = jest.fn();
    const onWeightChange = jest.fn();
    // A switch the test flips, so the same row can turn read-only in place.
    let setReadOnly: (readOnly: boolean) => void = () => {};
    function Row() {
      const [readOnly, set] = useState(false);
      setReadOnly = set;
      return <TrackingSetRow {...props({ readOnly, onRepsChange, onWeightChange })} />;
    }
    await renderWithDialogs(<Row />);
    await fireEvent.press(screen.getByLabelText("More reps for set 2"));
    expect(onRepsChange).toHaveBeenCalledWith(9);
    await fireEvent.press(label());
    await typeAndSubmit(screen.getByLabelText("Weight for set 2"), "65");
    expect(onWeightChange).toHaveBeenLastCalledWith(65);
    const drag = await dragWeight();
    await drag.to(70);
    await drag.end();
    expect(onWeightChange).toHaveBeenLastCalledWith(70);
    expect(slider().props.disabled).toBe(false);
    expect(slider().props.thumbTintColor).toBe(Accent);
    expect(drawnFill().backgroundColor).toBe(Accent);
    expect(slider().props.minimumTrackTintColor).toBe("transparent");

    // The same row turning read-only greys out at once.
    await act(async () => setReadOnly(true));
    expect(slider().props.thumbTintColor).toBe(Colors.light.textSecondary);
    expect(drawnFill().backgroundColor).toBe(Colors.light.textSecondary);
  });

  test("C-S11 R-CMP-SLIDER: the drawn track is 6 dp tall with pill ends, faint, and its filled part ends under the thumb at the range's minimum, middle and maximum, following a drag", async () => {
    const range = { min: 30, max: 90, step: 0.5 };
    const fillFor = (value: number) => sliderXOf(value, SLIDER_WIDTH, SLIDER_TRACK_INSET, range) - SLIDER_TRACK_INSET;
    await renderWithDialogs(<TrackingSetRow {...props({ weight: 30, range })} />);
    const drag = await dragWeight();
    expect(drawnTrack()).toMatchObject({
      position: "absolute",
      height: 6,
      top: (SLIDER_HEIGHT - 6) / 2,
      left: SLIDER_TRACK_INSET,
      width: SLIDER_WIDTH - 2 * SLIDER_TRACK_INSET,
      borderRadius: Radius.pill,
      opacity: 0.3,
    });
    expect(drawnFill()).toMatchObject({ height: 6, left: SLIDER_TRACK_INSET, borderRadius: Radius.pill, width: 0 });
    expect(drawnFill().opacity).toBeUndefined();
    await drag.to(60);
    expect(drawnFill().width).toBe(fillFor(60));
    expect(drawnFill().width).toBe((SLIDER_WIDTH - 2 * SLIDER_TRACK_INSET) / 2);
    await drag.to(90);
    expect(drawnFill().width).toBe(SLIDER_WIDTH - 2 * SLIDER_TRACK_INSET);
    await drag.end();
  });

  test("C-S10 R-TRK-3: the row shows the exercise's 'RIR <n>' directly below its reps, centred between − and +, in the secondary colour, also when read-only; without a target, none", async () => {
    // The reps text then the RIR label, alone in a centred column that sits
    // between the − and + buttons.
    const expectBelowReps = (rir: string) => {
      const column = screen.getByTestId("reps-column-2");
      expect(StyleSheet.flatten(column.props.style)).toMatchObject({ alignItems: "center" });
      expect(within(column).getAllByText(/./).map((t) => t.props.children).flat().join("")).toBe(`8 reps${rir}`);
      const header = column.parent!;
      const siblings = header.children.filter((c) => typeof c !== "string");
      const at = siblings.indexOf(column);
      expect(at).toBeGreaterThan(0);
      expect(siblings[at - 1]).toBe(screen.getByLabelText("Fewer reps for set 2"));
      expect(siblings[at + 1]).toBe(screen.getByLabelText("More reps for set 2"));
    };
    const view = await renderWithDialogs(<TrackingSetRow {...props({ targetRir: 2 })} />);
    expect(screen.getByText("RIR 2")).toHaveStyle({ color: Colors.light.textSecondary });
    expectBelowReps("RIR 2");
    await view.unmount();
    await renderWithDialogs(<TrackingSetRow {...props({ targetRir: 0, readOnly: true })} />);
    expect(screen.getByText("RIR 0")).toBeOnTheScreen();
    expectBelowReps("RIR 0");
    await screen.unmount();
    await renderWithDialogs(<TrackingSetRow {...props()} />);
    expect(screen.queryByText(/^RIR/)).toBeNull();
  });

  test("C-S09 R-CMP-SLIDER: the weight is set larger and bolder than the reps, the same when read-only, on one line", async () => {
    await renderWithDialogs(<TrackingSetRow {...props({ weight: 102.125, range: { min: 72, max: 132, step: 0.125 } })} />);
    const size = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style);
    const weight = size("102.125");
    const reps = size("8 reps");
    expect(weight.fontSize).toBeGreaterThan(reps.fontSize);
    expect(Number(weight.fontWeight)).toBeGreaterThan(Number(reps.fontWeight));
    expect(screen.getByText("102.125").props.numberOfLines).toBe(1);
    await screen.unmount();
    await renderWithDialogs(<TrackingSetRow {...props({ weight: 102.125, range: { min: 72, max: 132, step: 0.125 }, readOnly: true })} />);
    expect(size("102.125").fontSize).toBe(weight.fontSize);
  });
});
