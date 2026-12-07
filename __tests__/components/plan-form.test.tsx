import { act, fireEvent, screen } from "@testing-library/react-native";

import type { ExerciseRowProps } from "@/components/exercise-row";
import { PlanForm } from "@/components/plan-form";
import { Spacing } from "@/constants/theme";
import type { DraftExercise } from "@/utils/plan-draft";

import { createPlan } from "@/services/workout";

import { ex, planInput } from "../../test/factories";
import {
  commitName,
  expectDialog,
  fillPlanForm,
  fillRow,
  findHosts,
  formRow,
  numberFields,
  pressDialogButton,
  renderWithDialogs,
  stepField,
} from "../../test/render";

/** The latest props of each row, so a test can drive the JS side of its drag gesture. */
const mockRows: Record<number, ExerciseRowProps> = {};

jest.mock("@/components/exercise-row", () => {
  const actual = jest.requireActual("@/components/exercise-row");
  return {
    ...actual,
    ExerciseRow: (props: ExerciseRowProps) => {
      mockRows[props.index] = props;
      return <actual.ExerciseRow {...props} />;
    },
  };
});

const draft = (name: string): DraftExercise => ({
  name,
  tips: `${name} tips`,
  sliderStep: "0.5",
  sliderStepEdited: false,
  sets: "3",
  reps: "8",
  rir: "2",
  rest: "90",
});

const names = () => screen.getAllByPlaceholderText("Exercise").map((input) => input.props.value);
const rowCount = () => screen.queryAllByPlaceholderText("Exercise").length;

async function measure(heights: number[]) {
  await act(async () => {
    heights.forEach((height, index) => mockRows[index].onMeasured(index, height));
  });
}

/** One whole drag: the gesture activates, moves by `travel` and is released. */
async function drag(index: number, travel: number) {
  await act(async () => mockRows[index].onDragStart?.(index));
  await act(async () => mockRows[index].onDragMove?.(travel));
  await act(async () => mockRows[index].onDragEnd?.());
}


describe("PlanForm", () => {
  test("C-F01 R-CREATE-1: the form starts with one blank row, and rows can be added and removed", async () => {
    await renderWithDialogs(<PlanForm saveLabel="Save" onSubmit={jest.fn()} />);
    expect(names()).toEqual([""]);
    await fireEvent.press(screen.getByLabelText("Add exercise"));
    await fireEvent.press(screen.getByLabelText("Add exercise"));
    expect(rowCount()).toBe(3);
    await fireEvent.press(screen.getAllByLabelText("Delete exercise")[1]);
    expect(rowCount()).toBe(2);
  });

  test("C-F01 R-CREATE-1: deleting a row removes its own values", async () => {
    await renderWithDialogs(<PlanForm saveLabel="Save" initialExercises={[draft("A"), draft("B"), draft("C")]} onSubmit={jest.fn()} />);
    await fireEvent.press(screen.getAllByLabelText("Delete exercise")[1]);
    expect(names()).toEqual(["A", "C"]);
  });

  test("C-F02 R-CMP-FORM: the title goes as typed, names trimmed, numbers through Number, a blank RIR or rest as NaN and blank tips as undefined", async () => {
    const onSubmit = jest.fn();
    await renderWithDialogs(<PlanForm saveLabel="Save" onSubmit={onSubmit} />);
    await fillPlanForm("  Title  ", [
      { name: "  Bench ", tips: "  ", sets: "3", reps: "abc", rir: "", rest: "" },
      { name: "Row", tips: " keep ", sets: "2.5", reps: "8", rir: " 1 ", rest: "60", sliderStep: "1,5" },
    ]);
    await fireEvent.press(screen.getByLabelText("Save"));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      title: "  Title  ",
      exercises: [
        { name: "Bench", tips: undefined, sliderStep: 0.5, sets: 3, reps: NaN, rir: NaN, restSecs: NaN },
        { name: "Row", tips: "keep", sliderStep: 1.5, sets: 2.5, reps: 8, rir: 1, restSecs: 60 },
      ],
    });
  });

  test("C-F03 R-CREATE-3: an onSubmit throw shows 'Could not save plan' with its message, and the form keeps its values", async () => {
    const onSubmit = jest.fn(() => {
      throw new Error("refused");
    });
    await renderWithDialogs(<PlanForm saveLabel="Save" onSubmit={onSubmit} />);
    await fillPlanForm("Title", [formRow()]);
    await fireEvent.press(screen.getByLabelText("Save"));
    await expectDialog("Could not save plan", "refused");
    await pressDialogButton("OK");
    expect(screen.getByPlaceholderText("Plan name").props.value).toBe("Title");
    expect(names()).toEqual(["Bench"]);
    expect(numberFields(0).reps.props.value).toBe("8");
  });

  test("C-F04 R-CREATE-2: a drag down moves the row, onSubmit gets the new order, and every row keeps its own values", async () => {
    const onSubmit = jest.fn();
    await renderWithDialogs(
      <PlanForm saveLabel="Save" initialTitle="T" initialExercises={[draft("A"), draft("B"), draft("C")]} onSubmit={onSubmit} />,
    );
    await measure([100, 50, 70]);
    // A's centre travels from 50 to 210, nearest to C's slot.
    await drag(0, 160);
    expect(names()).toEqual(["B", "C", "A"]);
    expect(screen.getAllByPlaceholderText("Tips (optional)").map((input) => input.props.value)).toEqual([
      "B tips",
      "C tips",
      "A tips",
    ]);
    await fireEvent.press(screen.getByLabelText("Save"));
    expect((onSubmit.mock.calls[0][0] as { exercises: { name: string }[] }).exercises.map((e) => e.name)).toEqual(["B", "C", "A"]);
  });

  test("C-F04 R-CREATE-2: a drag up moves the row", async () => {
    await renderWithDialogs(<PlanForm saveLabel="Save" initialExercises={[draft("A"), draft("B"), draft("C")]} onSubmit={jest.fn()} />);
    await measure([100, 50, 70]);
    await drag(2, -160);
    expect(names()).toEqual(["C", "A", "B"]);
  });

  test("C-F04 R-CREATE-2: heights move with their rows", async () => {
    await renderWithDialogs(<PlanForm saveLabel="Save" initialExercises={[draft("A"), draft("B"), draft("C")]} onSubmit={jest.fn()} />);
    await measure([100, 50, 70]);
    await drag(0, 160);
    // Now 50, 70, 100: the last row may travel up past both of the others, and no further down.
    expect(mockRows[2].minTravel).toBe(-(50 + 70 + 2 * Spacing.two));
    expect(mockRows[2].maxTravel).toBe(0);
    expect(mockRows[0].minTravel).toBe(-0);
    expect(mockRows[0].maxTravel).toBe(70 + 100 + 2 * Spacing.two);
  });

  test("C-F04 R-CREATE-2: a real layout event reports the row's height", async () => {
    await renderWithDialogs(<PlanForm saveLabel="Save" initialExercises={[draft("A"), draft("B")]} onSubmit={jest.fn()} />);
    expect(mockRows[0].maxTravel).toBe(0);
    const cards = findHosts((props, node) => node.type === "View" && typeof props.onLayout === "function");
    await fireEvent(cards[0], "layout", { nativeEvent: { layout: { height: 100 } } });
    await fireEvent(cards[1], "layout", { nativeEvent: { layout: { height: 50 } } });
    expect(mockRows[0].maxTravel).toBe(50 + Spacing.two);
  });

  test("C-F05 R-CREATE-2: add and delete are ignored while a drag is in flight", async () => {
    await renderWithDialogs(<PlanForm saveLabel="Save" initialExercises={[draft("A"), draft("B")]} onSubmit={jest.fn()} />);
    await measure([100, 50]);
    await act(async () => mockRows[0].onDragStart?.(0));
    expect(mockRows[1].dragInFlight).toBe(true);
    await fireEvent.press(screen.getByLabelText("Add exercise"));
    await fireEvent.press(screen.getAllByLabelText("Delete exercise")[1]);
    expect(names()).toEqual(["A", "B"]);
    await act(async () => mockRows[0].onDragEnd?.());
    await fireEvent.press(screen.getByLabelText("Add exercise"));
    expect(rowCount()).toBe(3);
  });

  test("C-F06 R-CREATE-2: a drag before all heights are measured does not reorder", async () => {
    await renderWithDialogs(<PlanForm saveLabel="Save" initialExercises={[draft("A"), draft("B")]} onSubmit={jest.fn()} />);
    await act(async () => mockRows[0].onMeasured(0, 100));
    await drag(0, 500);
    expect(names()).toEqual(["A", "B"]);
  });

  test("C-F06 R-CREATE-2: a release without movement does not reorder", async () => {
    await renderWithDialogs(<PlanForm saveLabel="Save" initialExercises={[draft("A"), draft("B")]} onSubmit={jest.fn()} />);
    await measure([100, 50]);
    await act(async () => mockRows[0].onDragStart?.(0));
    await act(async () => mockRows[0].onDragEnd?.());
    expect(names()).toEqual(["A", "B"]);
  });
});

describe("PlanForm slider step", () => {
  const step = (index = 0) => stepField(index).props.value;

  test.each([
    ["", NaN],
    ["  ", NaN],
    ["abc", NaN],
    ["0", 0],
    ["2.5", 2.5],
    ["2,5", 2.5],
  ])("C-F02 R-CMP-FORM: a slider step typed as %j goes as %d", async (text, value) => {
    const onSubmit = jest.fn();
    await renderWithDialogs(<PlanForm saveLabel="Save" onSubmit={onSubmit} />);
    await fillPlanForm("T", [formRow({ sliderStep: text })]);
    await fireEvent.press(screen.getByLabelText("Save"));
    expect(onSubmit.mock.calls[0][0].exercises[0].sliderStep).toBe(value);
  });

  test("C-F07 R-CREATE-1: a new row's slider step starts at 0.5", async () => {
    await renderWithDialogs(<PlanForm saveLabel="Save" onSubmit={jest.fn()} />);
    expect(step()).toBe("0.5");
    await fireEvent.press(screen.getByLabelText("Add exercise"));
    expect(step(1)).toBe("0.5");
  });

  test("C-F07 R-CREATE-1: the step field reads 'Step', so the row's labels stay on one line, and screen readers still hear 'Slider step'", async () => {
    await renderWithDialogs(<PlanForm saveLabel="Save" onSubmit={jest.fn()} />);
    expect(screen.getByText("Step")).toBeOnTheScreen();
    expect(screen.queryByText("Slider step")).toBeNull();
    expect(screen.getByLabelText("Slider step")).toHaveProp("value", "0.5");
  });

  test("C-F07 R-CREATE-1: a committed name no exercise has keeps the step, which stays editable", async () => {
    await createPlan(planInput({ exercises: [ex("Squat", { sliderStep: 2.5 })] }));
    await renderWithDialogs(<PlanForm saveLabel="Save" onSubmit={jest.fn()} />);
    await fillRow(0, { name: "Lunge" });
    await commitName(0);
    expect(step()).toBe("0.5");
    await fillRow(0, { sliderStep: "1.25" });
    expect(step()).toBe("1.25");
  });

  test("C-F07 R-CREATE-1: a committed name matching a stored exercise, after trimming, prefills its step", async () => {
    await createPlan(planInput({ exercises: [ex("Squat", { sliderStep: 2.5 })] }));
    await renderWithDialogs(<PlanForm saveLabel="Save" onSubmit={jest.fn()} />);
    await fireEvent.press(screen.getByLabelText("Add exercise"));
    await fillRow(1, { name: " Squat " });
    expect(step(1)).toBe("0.5");
    await commitName(1);
    expect([step(0), step(1)]).toEqual(["0.5", "2.5"]);
  });

  test("C-F07 R-CREATE-1: a typed step is not overwritten by a committed name", async () => {
    await createPlan(planInput({ exercises: [ex("Squat", { sliderStep: 2.5 })] }));
    await renderWithDialogs(<PlanForm saveLabel="Save" onSubmit={jest.fn()} />);
    await fillRow(0, { sliderStep: "1" });
    await fillRow(0, { name: "Squat" });
    await commitName(0);
    expect(step()).toBe("1");
  });

  test("C-F07 R-CREATE-1: a later name that matches nothing leaves a prefilled step alone", async () => {
    await createPlan(planInput({ exercises: [ex("Squat", { sliderStep: 2.5 })] }));
    await renderWithDialogs(<PlanForm saveLabel="Save" onSubmit={jest.fn()} />);
    await fillRow(0, { name: "Squat" });
    await commitName(0);
    await fillRow(0, { name: "Lunge" });
    await commitName(0);
    expect(step()).toBe("2.5");
  });
});
