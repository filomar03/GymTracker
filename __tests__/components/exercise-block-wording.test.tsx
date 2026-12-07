import { render, screen } from "@testing-library/react-native";

import { ExerciseBlock } from "@/components/exercise-block";
import { settingsParts, settingsText } from "@/utils/exercise-wording";

const exercise = (overrides = {}) => ({ name: "Bench", tips: null, sets: 3, reps: 8, restSecs: 60, rir: 2, ...overrides }) as never;

describe("ExerciseBlock wording", () => {
  test("C-M07 R-VIEW-1: the prescription is written in words: '3 sets · 8 reps · RIR 2 · rest 60 s'", async () => {
    await render(<ExerciseBlock exercise={exercise()} />);
    expect(screen.getByText("3 sets · 8 reps · RIR 2 · rest 60 s")).toBeOnTheScreen();
  });

  test("C-M07: one set and one rep are singular, and RIR 0 is written", async () => {
    await render(<ExerciseBlock exercise={exercise({ sets: 1, reps: 1, rir: 0 })} />);
    expect(screen.getByText("1 set · 1 rep · RIR 0 · rest 60 s")).toBeOnTheScreen();
  });

  test("C-M07 R-SESS-3: the graphs' settings line shares the words, one part per setting in display order", () => {
    const settings = { sets: 1, reps: 12, rir: 1, restSecs: 120 };
    expect(settingsParts(settings)).toEqual([
      { key: "sets", text: "1 set" },
      { key: "reps", text: "12 reps" },
      { key: "rir", text: "RIR 1" },
      { key: "restSecs", text: "rest 120 s" },
    ]);
    expect(settingsText(settings)).toBe("1 set · 12 reps · RIR 1 · rest 120 s");
  });
});
