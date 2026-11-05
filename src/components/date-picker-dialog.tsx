import { useState } from "react";

import { MonthCalendar } from "@/components/month-calendar";
import { MonthYearPicker } from "@/components/month-year-picker";
import { PickerModal } from "@/components/picker-modal";
import { dateKey } from "@/utils/date";

export interface DatePickerDialogProps {
  title: string;
  /** The day shown first and picked until another is chosen. */
  value: Date;
  onCancel: () => void;
  /** The picked day, at 00:00 local time. */
  onDone: (day: Date) => void;
}

/** The local day of `date` as `YYYY-MM-DD`. */
const keyOf = (date: Date) => dateKey(date.getFullYear(), date.getMonth() + 1, date.getDate());

/**
 * A modal date picker: a month and year stepper over a month grid, the picked
 * day an accent circle. Mount it only while open. Any day can be picked. The
 * grid always takes six rows, so stepping months never changes the dialog's size.
 */
export function DatePickerDialog({ title, value, onCancel, onDone }: DatePickerDialogProps) {
  const [shown, setShown] = useState({ year: value.getFullYear(), month: value.getMonth() + 1 });
  const [selected, setSelected] = useState(keyOf(value));

  const done = () => {
    const [year, month, day] = selected.split("-").map(Number);
    onDone(new Date(year, month - 1, day));
  };

  return (
    <PickerModal title={title} onCancel={onCancel} onDone={done}>
      <MonthYearPicker
        year={shown.year}
        month={shown.month}
        onChange={(year, month) => setShown({ year, month })}
      />
      <MonthCalendar
        year={shown.year}
        month={shown.month}
        highlighted={new Set()}
        today={keyOf(new Date())}
        selected={selected}
        allDaysPressable
        fixedHeight
        onDayPress={setSelected}
      />
    </PickerModal>
  );
}
