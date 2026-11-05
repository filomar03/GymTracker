/**
 * Drives the app's own date and time pickers the way a user does: through the
 * field's two values, the steppers and Done (design: own date and time pickers).
 */
import { fireEvent, screen } from "@testing-library/react-native";

const MONTH_NAMES = Array.from({ length: 12 }, (_, m) =>
  new Date(2024, m, 1).toLocaleDateString(undefined, { month: "long" }),
);

/** The month (0-11) and year the open date picker shows. */
function shownMonth(): { year: number; month: number } {
  const year = Number(screen.getByText(/^\d{4}$/).children.join(""));
  const month = MONTH_NAMES.findIndex((name) => screen.queryByText(name) !== null);
  return { year, month };
}

/** Opens `label`'s date picker, picks `target`'s local day and confirms. */
export async function pickDate(label: string, target: Date): Promise<void> {
  await fireEvent.press(screen.getByLabelText(`${label} date`));
  for (let guard = 0; guard < 2000; guard++) {
    const { year, month } = shownMonth();
    const delta = (target.getFullYear() - year) * 12 + (target.getMonth() - month);
    if (delta === 0) break;
    const yearsApart = Math.trunc(delta / 12);
    const press = yearsApart !== 0 ? (yearsApart > 0 ? "Next year" : "Previous year") : delta > 0 ? "Next month" : "Previous month";
    await fireEvent.press(screen.getByLabelText(press));
  }
  const day = target.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  await fireEvent.press(screen.getByLabelText(day));
  await fireEvent.press(screen.getByLabelText("Done"));
}

/** Steps a value from `from` to `to` on a wrapping ring of `size`, the shorter way round. */
async function stepTo(from: number, to: number, size: number, more: string, fewer: string): Promise<void> {
  const up = (to - from + size) % size;
  const down = size - up;
  const [times, label] = up <= down ? [up, more] : [down, fewer];
  for (let i = 0; i < times; i++) await fireEvent.press(screen.getByLabelText(label));
}

/** Opens `label`'s time picker, sets `target`'s local hour and minute and confirms. */
export async function pickTime(label: string, target: Date): Promise<void> {
  await fireEvent.press(screen.getByLabelText(`${label} time`));
  const hour = Number(screen.getByLabelText(/^Hour \d\d$/).props.accessibilityLabel.slice(5));
  const minute = Number(screen.getByLabelText(/^Minute \d\d$/).props.accessibilityLabel.slice(7));
  await stepTo(hour, target.getHours(), 24, "More hours", "Fewer hours");
  await stepTo(minute, target.getMinutes(), 60, "More minutes", "Fewer minutes");
  await fireEvent.press(screen.getByLabelText("Done"));
}

/** Picks a whole moment in `label`'s field: its date, then its time. */
export async function pickDateTime(label: string, target: Date): Promise<void> {
  await pickDate(label, target);
  await pickTime(label, target);
}
