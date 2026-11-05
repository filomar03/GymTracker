import { render, screen } from "@testing-library/react-native";

import { ExerciseBlock } from "@/components/exercise-block";

const exercise = (overrides = {}) => ({ name: "Bench", tips: null, sets: 3, reps: 8, restSecs: 60, ...overrides }) as never;

describe("ExerciseBlock wording", () => {
  test("C-M07: the prescription is written in words: '3 sets · 8 reps · rest 60 s'", async () => {
    await render(<ExerciseBlock exercise={exercise()} />);
    expect(screen.getByText("3 sets · 8 reps · rest 60 s")).toBeOnTheScreen();
  });

  test("C-M07: one set and one rep are singular", async () => {
    await render(<ExerciseBlock exercise={exercise({ sets: 1, reps: 1 })} />);
    expect(screen.getByText("1 set · 1 rep · rest 60 s")).toBeOnTheScreen();
  });
});
