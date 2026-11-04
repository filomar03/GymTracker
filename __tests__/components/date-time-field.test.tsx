import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Platform } from "react-native";

import { DateTimeField } from "@/components/date-time-field";
import { Accent } from "@/constants/theme";
import * as ColorScheme from "@/hooks/use-color-scheme";

import { androidPickers } from "../../test/mocks/datetimepicker";
import { withTimeZone } from "../../test/time";

const STORED = "2026-10-28T23:30:00.000Z";

async function renderField(value = STORED) {
  const onChange = jest.fn();
  await render(<DateTimeField label="Started" value={value} onChange={onChange} />);
  return onChange;
}

describe("on Android", () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, "OS", "android");
  });

  const open = () => fireEvent.press(screen.getByLabelText(/^Started: /));
  const answer = (index: number, date: Date) => act(async () => androidPickers()[index].onValueChange({}, date));

  test("C-DF01 R-SESS-4: the field shows the session's local date and time", async () => {
    await withTimeZone("Europe/Rome", async () => {
      await renderField();
      expect(screen.getByText("Started")).toBeOnTheScreen();
      expect(screen.getByText("29 October 2026 at 00:30")).toBeOnTheScreen();
    });
  });

  test("C-DF02 R-SESS-4: a tap opens the date picker on the shown value, and a chosen date opens the time picker", async () => {
    const onChange = await renderField();
    expect(androidPickers()).toHaveLength(0);
    await open();
    expect(androidPickers()).toEqual([expect.objectContaining({ mode: "date", value: new Date(STORED) })]);
    await answer(0, new Date("2026-10-20T23:30:00.000Z"));
    expect(androidPickers()[1]).toEqual(
      expect.objectContaining({ mode: "time", value: new Date("2026-10-20T23:30:00.000Z") }),
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  test("C-DF03 R-SESS-4: the chosen date and time are reported together, to the minute", async () => {
    const onChange = await renderField();
    await open();
    await answer(0, new Date("2026-10-20T10:00:00.000Z"));
    await answer(1, new Date("2026-10-20T18:05:42.000Z"));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(new Date("2026-10-20T18:05:00.000Z"));
  });

  test("C-DF03 R-SESS-4: the pick follows local time across a UTC day", async () => {
    await withTimeZone("Europe/Rome", async () => {
      const onChange = await renderField();
      await open();
      // 20 Oct in Rome (CEST), then 00:30 local.
      await answer(0, new Date("2026-10-19T22:00:00.000Z"));
      await answer(1, new Date("2026-10-19T22:30:00.000Z"));
      expect(onChange).toHaveBeenCalledWith(new Date("2026-10-19T22:30:00.000Z"));
    });
  });

  test("C-DF04 R-SESS-4: the pickers do not limit the range, as a future end is reported on save", async () => {
    await renderField();
    await open();
    expect(androidPickers()[0]).not.toHaveProperty("maximumDate");
  });

  test("C-DF05 R-SESS-4: an unanswered dialog reports nothing", async () => {
    const onChange = await renderField();
    await open();
    expect(onChange).not.toHaveBeenCalled();
    await answer(0, new Date("2026-10-20T10:00:00.000Z"));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("on iOS", () => {
  test("C-DF06 R-SESS-4: a compact picker shows the value, and a change is reported to the minute", async () => {
    const onChange = await renderField();
    const picker = screen.getByLabelText("Started");
    expect(picker.props).toMatchObject({ value: new Date(STORED), mode: "datetime", display: "compact", accentColor: Accent });
    await fireEvent(picker, "valueChange", {}, new Date("2026-10-20T18:05:42.000Z"));
    expect(onChange).toHaveBeenCalledWith(new Date("2026-10-20T18:05:00.000Z"));
    expect(androidPickers()).toHaveLength(0);
  });

  test.each(["light", "dark"] as const)("C-DF06 R-SESS-4: the picker follows the %s theme", async (scheme) => {
    jest.spyOn(ColorScheme, "useColorScheme").mockReturnValue(scheme);
    await renderField();
    expect(screen.getByLabelText("Started").props.themeVariant).toBe(scheme);
  });
});
