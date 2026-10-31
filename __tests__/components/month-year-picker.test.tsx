import { fireEvent, render, screen } from "@testing-library/react-native";

import { MonthYearPicker } from "@/components/month-year-picker";

const renderPicker = (year: number, month: number, isCurrent = false) => {
  const onChange = jest.fn();
  const onToday = jest.fn();
  return render(<MonthYearPicker year={year} month={month} onChange={onChange} onToday={onToday} isCurrent={isCurrent} />).then(() => ({
    onChange,
    onToday,
  }));
};

describe("MonthYearPicker", () => {
  test("C-M03 R-CMP-CALENDAR: it shows the month and the year", async () => {
    await renderPicker(2026, 10);
    expect(screen.getByText("October")).toBeOnTheScreen();
    expect(screen.getByText("2026")).toBeOnTheScreen();
  });

  test("C-M03 R-CMP-CALENDAR: December goes to January of the next year", async () => {
    const { onChange } = await renderPicker(2026, 12);
    await fireEvent.press(screen.getByLabelText("Next month"));
    expect(onChange).toHaveBeenCalledWith(2027, 1);
  });

  test("C-M03 R-CMP-CALENDAR: January goes back to December of the previous year", async () => {
    const { onChange } = await renderPicker(2026, 1);
    await fireEvent.press(screen.getByLabelText("Previous month"));
    expect(onChange).toHaveBeenCalledWith(2025, 12);
  });

  test("C-M03 R-CMP-CALENDAR: the year steppers keep the month", async () => {
    const { onChange } = await renderPicker(2026, 5);
    await fireEvent.press(screen.getByLabelText("Next year"));
    expect(onChange).toHaveBeenLastCalledWith(2027, 5);
    await fireEvent.press(screen.getByLabelText("Previous year"));
    expect(onChange).toHaveBeenLastCalledWith(2025, 5);
  });

  test("C-M03 R-CMP-CALENDAR: Today is disabled when the current month shows, and enabled otherwise", async () => {
    const { onToday } = await renderPicker(2026, 10, true);
    const today = screen.getByLabelText("Go to current month");
    expect(today).toBeDisabled();
    await fireEvent.press(today);
    expect(onToday).not.toHaveBeenCalled();
  });

  test("C-M03 R-CMP-CALENDAR: Today returns to the current month in one control", async () => {
    const { onToday } = await renderPicker(2020, 1, false);
    await fireEvent.press(screen.getByLabelText("Go to current month"));
    expect(onToday).toHaveBeenCalledTimes(1);
  });
});
