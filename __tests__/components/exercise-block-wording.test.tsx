import { render, screen } from "@testing-library/react-native";

import { ExerciseBlock } from "@/components/exercise-block";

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
});
