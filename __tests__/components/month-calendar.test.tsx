import { fireEvent, render, screen } from "@testing-library/react-native";

import { MonthCalendar } from "@/components/month-calendar";
import { Accent, OnAccent, OnPlanColor, PlanPalette } from "@/constants/theme";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const renderCalendar = (highlighted: string[] = [], today = "2026-10-21", onDayPress = jest.fn()) =>
  render(<MonthCalendar year={2026} month={10} highlighted={new Set(highlighted)} today={today} onDayPress={onDayPress} />);

describe("MonthCalendar", () => {
  test("C-M02 R-CMP-CALENDAR: the weekday header starts on Monday", async () => {
    await renderCalendar();
    const header = screen.getAllByText(new RegExp(`^(${WEEKDAYS.join("|")})$`)).map((node) => node.children.join(""));
    expect(header).toEqual(WEEKDAYS);
  });

  test("C-M02 R-CMP-CALENDAR R-PROG-2: only highlighted days are pressable, with a long-date label, and press reports YYYY-MM-DD", async () => {
    const onDayPress = jest.fn();
    await renderCalendar(["2026-10-05", "2026-10-21"], "2026-10-21", onDayPress);
    const days = screen.getAllByRole("button");
    expect(days.map((day) => day.props.accessibilityLabel)).toEqual(["Monday 5 October", "Wednesday 21 October"]);
    await fireEvent.press(days[0]);
    expect(onDayPress).toHaveBeenCalledWith("2026-10-05");
  });

  test("C-M02 R-PROG-2: a day that is not highlighted is inert", async () => {
    const onDayPress = jest.fn();
    await renderCalendar();
    await fireEvent.press(screen.getByText("12"));
    expect(onDayPress).not.toHaveBeenCalled();
    expect(screen.queryAllByRole("button")).toEqual([]);
  });

  test("C-M02 R-CMP-CALENDAR: today is ringed", async () => {
    await renderCalendar();
    const circle = (day: string) => screen.getByText(day).parent!;
    expect(circle("21")).toHaveStyle({ borderColor: Accent });
    expect(circle("20")).toHaveStyle({ borderColor: "transparent" });
  });

  test("C-M02 R-CMP-CALENDAR: a highlighted today's ring contrasts with its fill", async () => {
    await renderCalendar(["2026-10-21"]);
    const circle = screen.getByText("21").parent!;
    expect(circle).toHaveStyle({ backgroundColor: Accent });
    expect(circle).not.toHaveStyle({ borderColor: Accent });
  });

  test("C-M10 R-PROG-2 R-PLAN-COLOR: a highlighted day takes its dayColors entry, others Accent; the label is dark on a plan colour and white on Accent; a colour for a plain day draws nothing", async () => {
    const dayColors = new Map([
      ["2026-10-05", PlanPalette[2]],
      ["2026-10-12", PlanPalette[4]],
    ]);
    await render(
      <MonthCalendar
        year={2026}
        month={10}
        highlighted={new Set(["2026-10-05", "2026-10-06"])}
        dayColors={dayColors}
        today="2026-10-21"
        onDayPress={jest.fn()}
      />,
    );
    const circle = (day: string) => screen.getByText(day).parent!;
    expect(circle("5")).toHaveStyle({ backgroundColor: PlanPalette[2] });
    expect(circle("6")).toHaveStyle({ backgroundColor: Accent });
    expect(circle("12")).not.toHaveStyle({ backgroundColor: PlanPalette[4] });
    expect(screen.getByText("5")).toHaveStyle({ color: OnPlanColor });
    expect(screen.getByText("6")).toHaveStyle({ color: OnAccent });
  });

  test("C-M10 R-CMP-CALENDAR: without dayColors every highlighted day is Accent, as before", async () => {
    await renderCalendar(["2026-10-05"]);
    expect(screen.getByText("5").parent!).toHaveStyle({ backgroundColor: Accent });
  });
});
