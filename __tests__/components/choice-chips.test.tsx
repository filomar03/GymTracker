import { fireEvent, render, screen } from "@testing-library/react-native";

import { ChoiceChips } from "@/components/choice-chips";

const renderChips = async (value = 6) => {
  const onChange = jest.fn();
  await render(<ChoiceChips label="Period" options={[1, 6, 12]} value={value} format={(n) => `${n} mo`} onChange={onChange} />);
  return onChange;
};

describe("ChoiceChips", () => {
  test("C-M06 R-SESS-3: a radio group named by its label, with one radio chip per option and the format text", async () => {
    await renderChips();
    expect(screen.getByLabelText("Period")).toHaveProp("accessibilityRole", "radiogroup");
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    for (const name of ["1 mo", "6 mo", "12 mo"]) expect(screen.getByRole("radio", { name })).toBeOnTheScreen();
  });

  test("C-M06 R-SESS-3: exactly the chip of value has the checked state", async () => {
    await renderChips(12);
    expect(screen.getByRole("radio", { name: "12 mo" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "1 mo" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "6 mo" })).not.toBeChecked();
  });

  test("C-M06 R-SESS-3: pressing another chip calls onChange once with its option", async () => {
    const onChange = await renderChips();
    await fireEvent.press(screen.getByRole("radio", { name: "1 mo" }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(1);
  });

  test("C-M06 R-SESS-3: pressing the selected chip calls nothing", async () => {
    const onChange = await renderChips();
    await fireEvent.press(screen.getByRole("radio", { name: "6 mo" }));
    expect(onChange).not.toHaveBeenCalled();
  });

  test("C-M06 R-SESS-3: string options, as \"Exercise match\" uses them", async () => {
    const onChange = jest.fn();
    await render(
      <ChoiceChips
        label="Exercise match"
        options={["strict", "flexible"]}
        value="flexible"
        format={(option) => option.toUpperCase()}
        onChange={onChange}
      />,
    );
    expect(screen.getByLabelText("Exercise match")).toHaveProp("accessibilityRole", "radiogroup");
    expect(screen.getByRole("radio", { name: "FLEXIBLE" })).toBeChecked();
    await fireEvent.press(screen.getByRole("radio", { name: "STRICT" }));
    expect(onChange).toHaveBeenCalledWith("strict");
  });
});
