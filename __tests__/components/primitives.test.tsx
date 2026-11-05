import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { ActionFooter } from "@/components/action-footer";
import { FilledInput } from "@/components/filled-input";
import { IconButton } from "@/components/icon-button";
import { Segmented } from "@/components/segmented";
import { Toggle } from "@/components/toggle";
import { Colors } from "@/constants/theme";

describe("IconButton", () => {
  test("C-P01: a button named by its label that fires onPress", async () => {
    const onPress = jest.fn();
    await render(<IconButton symbol={{ ios: "trash", android: "delete" }} label="Delete" onPress={onPress} />);
    await fireEvent.press(screen.getByRole("button", { name: "Delete" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("C-P01: disabled shows the disabled state and does not fire", async () => {
    const onPress = jest.fn();
    await render(<IconButton symbol={{ ios: "trash", android: "delete" }} label="Delete" onPress={onPress} disabled />);
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
    await fireEvent.press(screen.getByRole("button", { name: "Delete" }));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe("FilledInput", () => {
  test("C-P02: a text input with no border, the field fill and the theme text colour", async () => {
    const onChangeText = jest.fn();
    await render(<FilledInput value="" onChangeText={onChangeText} placeholder="Name" />);
    const input = screen.getByPlaceholderText("Name");
    expect(input).toHaveStyle({ backgroundColor: Colors.light.field, color: Colors.light.text });
    expect(input).not.toHaveStyle({ borderWidth: 1 });
    await fireEvent.changeText(input, "Bench");
    expect(onChangeText).toHaveBeenCalledWith("Bench");
  });
});

describe("Toggle", () => {
  test("C-P03: a switch named by its label whose checked state follows value", async () => {
    await render(<Toggle value label="Include other versions" onValueChange={() => {}} />);
    expect(screen.getByRole("switch", { name: "Include other versions" })).toBeChecked();
  });

  test("C-P03: pressing it calls onValueChange with the opposite value; disabled does nothing", async () => {
    const onValueChange = jest.fn();
    const { rerender } = await render(<Toggle value={false} label="Flag" onValueChange={onValueChange} />);
    await fireEvent.press(screen.getByRole("switch", { name: "Flag" }));
    expect(onValueChange).toHaveBeenCalledWith(true);
    onValueChange.mockClear();
    await rerender(<Toggle value label="Flag" disabled onValueChange={onValueChange} />);
    await fireEvent.press(screen.getByRole("switch", { name: "Flag" }));
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe("Segmented", () => {
  const options = [1, 6, 12] as const;

  test("C-P04: a radio group with one radio per option; only the value is checked", async () => {
    await render(<Segmented label="Period" options={options} value={6} format={(n) => `${n} mo`} onChange={() => {}} />);
    expect(screen.getByLabelText("Period")).toHaveProp("accessibilityRole", "radiogroup");
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(screen.getByRole("radio", { name: "6 mo" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "1 mo" })).not.toBeChecked();
  });

  test("C-P04: pressing another option calls onChange once; pressing the selected one does nothing", async () => {
    const onChange = jest.fn();
    await render(<Segmented label="Period" options={options} value={6} format={(n) => `${n} mo`} onChange={onChange} />);
    await fireEvent.press(screen.getByRole("radio", { name: "6 mo" }));
    expect(onChange).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("radio", { name: "12 mo" }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(12);
  });
});

describe("ActionFooter", () => {
  test("C-P05: renders its children", async () => {
    await render(
      <ActionFooter>
        <Text>Save</Text>
      </ActionFooter>,
    );
    expect(screen.getByText("Save")).toBeOnTheScreen();
  });
});
