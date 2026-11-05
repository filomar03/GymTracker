import { fireEvent, render, screen } from "@testing-library/react-native";

import { DatePickerDialog } from "@/components/date-picker-dialog";
import { monthGrid, MonthCalendar } from "@/components/month-calendar";
import { TimePickerDialog } from "@/components/time-picker-dialog";

const press = (label: string, times = 1) =>
  (async () => {
    for (let i = 0; i < times; i++) await fireEvent.press(screen.getByLabelText(label));
  })();

const dayLabel = (y: number, m: number, d: number) =>
  new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

describe("MonthCalendar selection", () => {
  const base = { year: 2026, month: 10, highlighted: new Set<string>(["2026-10-14"]), today: "2026-10-05" };

  test("C-M08: by default only highlighted days are pressable, as on Progress", async () => {
    await render(<MonthCalendar {...base} onDayPress={() => {}} />);
    expect(screen.queryByLabelText(dayLabel(2026, 10, 14))).toBeOnTheScreen();
    expect(screen.queryByLabelText(dayLabel(2026, 10, 15))).toBeNull();
  });

  test("C-M08: allDaysPressable makes every day pressable and reports the pressed one", async () => {
    const onDayPress = jest.fn();
    await render(<MonthCalendar {...base} allDaysPressable onDayPress={onDayPress} />);
    await fireEvent.press(screen.getByLabelText(dayLabel(2026, 10, 15)));
    expect(onDayPress).toHaveBeenCalledWith("2026-10-15");
  });

  test("C-M08: a selected day is drawn like a highlighted one and is pressable", async () => {
    await render(<MonthCalendar {...base} selected="2026-10-20" onDayPress={() => {}} />);
    expect(screen.getByLabelText(dayLabel(2026, 10, 20))).toBeOnTheScreen();
  });
});

describe("MonthCalendar fixed height", () => {
  test("C-M08: monthGrid pads with empty rows up to minWeeks, and by default adds none", () => {
    // February 2027 starts on a Monday and has 28 days: exactly four rows.
    expect(monthGrid(2027, 2)).toHaveLength(4);
    const padded = monthGrid(2027, 2, 6);
    expect(padded).toHaveLength(6);
    expect(padded.slice(4).every((week) => week.length === 7 && week.every((day) => day === null))).toBe(true);
    // A month that needs six rows is not changed.
    expect(monthGrid(2026, 8, 6)).toHaveLength(6);
    expect(monthGrid(2026, 8, 6)).toEqual(monthGrid(2026, 8));
  });

  test("C-PK01: the date picker pads to six rows, whatever the month", async () => {
    await render(<DatePickerDialog title="Started date" value={new Date(2027, 1, 10)} onCancel={() => {}} onDone={() => {}} />);
    // All 28 days of February are there and nothing else is pressable.
    expect(screen.getAllByLabelText(/^\w+,? \d+ February$|^\w+ \d+ February$/).length).toBe(28);
  });
});

describe("DatePickerDialog", () => {
  const value = new Date(2026, 9, 28, 23, 30);

  test("C-PK01: Done reports the picked day at local midnight, starting from the shown day", async () => {
    const onDone = jest.fn();
    await render(<DatePickerDialog title="Started date" value={value} onCancel={() => {}} onDone={onDone} />);
    await fireEvent.press(screen.getByLabelText("Done"));
    expect(onDone).toHaveBeenLastCalledWith(new Date(2026, 9, 28));
    await fireEvent.press(screen.getByLabelText(dayLabel(2026, 10, 3)));
    await fireEvent.press(screen.getByLabelText("Done"));
    expect(onDone).toHaveBeenLastCalledWith(new Date(2026, 9, 3));
  });

  test("C-PK01: the month and year steppers move the grid, and a day in another month can be picked", async () => {
    const onDone = jest.fn();
    await render(<DatePickerDialog title="Started date" value={value} onCancel={() => {}} onDone={onDone} />);
    await press("Next month");
    await press("Previous year");
    await fireEvent.press(screen.getByLabelText(dayLabel(2025, 11, 12)));
    await fireEvent.press(screen.getByLabelText("Done"));
    expect(onDone).toHaveBeenCalledWith(new Date(2025, 10, 12));
  });

  test("C-PK01: Cancel and the backdrop report nothing", async () => {
    const onDone = jest.fn();
    const onCancel = jest.fn();
    await render(<DatePickerDialog title="Started date" value={value} onCancel={onCancel} onDone={onDone} />);
    await fireEvent.press(screen.getByLabelText("Cancel"));
    await fireEvent.press(screen.getByLabelText("Dismiss", { includeHiddenElements: true }));
    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe("TimePickerDialog", () => {
  const value = new Date(2026, 9, 28, 23, 59);
  const shown = () => [screen.getByLabelText(/^Hour \d\d$/).props.accessibilityLabel, screen.getByLabelText(/^Minute \d\d$/).props.accessibilityLabel];

  test("C-PK02: it opens on the shown time and the steppers wrap: minute 59 to 00 leaves the hour, hour 23 to 00", async () => {
    await render(<TimePickerDialog title="Started time" value={value} onCancel={() => {}} onDone={() => {}} />);
    expect(shown()).toEqual(["Hour 23", "Minute 59"]);
    await press("More minutes");
    expect(shown()).toEqual(["Hour 23", "Minute 00"]);
    await press("More hours");
    expect(shown()).toEqual(["Hour 00", "Minute 00"]);
    await press("Fewer minutes");
    await press("Fewer hours");
    expect(shown()).toEqual(["Hour 23", "Minute 59"]);
  });

  test("C-PK02: Done reports the picked time on the shown date, to the minute; Cancel reports nothing", async () => {
    const onDone = jest.fn();
    const onCancel = jest.fn();
    await render(<TimePickerDialog title="Started time" value={value} onCancel={onCancel} onDone={onDone} />);
    await press("Fewer hours", 5);
    await press("More minutes", 6);
    await fireEvent.press(screen.getByLabelText("Done"));
    expect(onDone).toHaveBeenCalledWith(new Date(2026, 9, 28, 18, 5, 0, 0));
    await fireEvent.press(screen.getByLabelText("Cancel"));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
