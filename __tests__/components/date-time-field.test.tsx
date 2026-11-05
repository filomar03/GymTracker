import { fireEvent, render, screen } from "@testing-library/react-native";

import { DateTimeField } from "@/components/date-time-field";
import { Accent } from "@/constants/theme";

import { pickDate, pickTime } from "../../test/pickers";
import { withTimeZone } from "../../test/time";

const STORED = "2026-10-28T23:30:00.000Z";

async function renderField(value = STORED) {
  const onChange = jest.fn();
  await render(<DateTimeField label="Started" value={value} onChange={onChange} />);
  return onChange;
}

describe("DateTimeField", () => {
  test("C-DF01 R-SESS-4: the field shows the session's local date and time as two values", async () => {
    await withTimeZone("Europe/Rome", async () => {
      await renderField();
      expect(screen.getByText("Started")).toBeOnTheScreen();
      expect(screen.getByLabelText("Started date")).toHaveTextContent("29 October 2026");
      expect(screen.getByLabelText("Started time")).toHaveTextContent("00:30");
    });
  });

  test("C-DF02 R-SESS-4: tapping the date opens the date picker on the shown day, and the time stays out of it", async () => {
    await renderField();
    await fireEvent.press(screen.getByLabelText("Started date"));
    expect(screen.getByLabelText("Next month")).toBeOnTheScreen();
    expect(screen.queryByLabelText("More hours")).toBeNull();
    // The shown day is the picked one, a pressable circle like a highlighted day.
    const shownDay = new Date(2026, 9, 28).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
    expect(screen.getByLabelText(shownDay)).toBeOnTheScreen();
  });

  test("C-DF02 R-SESS-4: tapping the time opens the time picker on the shown time", async () => {
    await renderField();
    await fireEvent.press(screen.getByLabelText("Started time"));
    expect(screen.getByLabelText("Hour 23")).toBeOnTheScreen();
    expect(screen.getByLabelText("Minute 30")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Next month")).toBeNull();
  });

  test("C-DF03 R-SESS-4: picking a date keeps the time, and picking a time keeps the date", async () => {
    const onChange = await renderField();
    await pickDate("Started", new Date(2026, 9, 20));
    expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 20, 23, 30, 0, 0));
    await pickTime("Started", new Date(2026, 9, 1, 18, 5));
    expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 28, 18, 5, 0, 0));
  });

  test("C-DF03 R-SESS-4: a pick is reported to the minute, in local time across a UTC day", async () => {
    await withTimeZone("Europe/Rome", async () => {
      const onChange = await renderField();
      await pickTime("Started", new Date(2026, 9, 1, 0, 45));
      // The stored 29 Oct 00:30 local (CET), moved to 00:45 local.
      expect(onChange).toHaveBeenCalledTimes(1);
      const picked = onChange.mock.calls[0][0] as Date;
      expect(picked.getSeconds()).toBe(0);
      expect(picked).toEqual(new Date("2026-10-28T23:45:00.000Z"));
    });
  });

  test("C-DF04 R-SESS-4: the pickers do not limit the range, as a future moment is reported on save", async () => {
    const onChange = await renderField();
    await pickDate("Started", new Date(2099, 0, 5));
    expect(onChange).toHaveBeenCalledWith(new Date(2099, 0, 5, 23, 30, 0, 0));
  });

  test("C-DF05 R-SESS-4: cancelling or tapping outside either picker reports nothing", async () => {
    const onChange = await renderField();
    await fireEvent.press(screen.getByLabelText("Started date"));
    await fireEvent.press(screen.getByLabelText("Next month"));
    await fireEvent.press(screen.getByLabelText("Cancel"));
    await fireEvent.press(screen.getByLabelText("Started time"));
    await fireEvent.press(screen.getByLabelText("More hours"));
    await fireEvent.press(screen.getByLabelText("Dismiss", { includeHiddenElements: true }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("More hours")).toBeNull();
  });

  test("C-DF06 R-SESS-4: the date and the time are shown in the accent colour", async () => {
    await renderField();
    expect(screen.getByText("28 October 2026")).toHaveStyle({ color: Accent });
    expect(screen.getByText("23:30")).toHaveStyle({ color: Accent });
  });
});
