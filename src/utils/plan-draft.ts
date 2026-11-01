import type { PlanInput } from "@/services/types";

/**
 * One draft exercise of a plan being created (later edited). Every field is
 * a string: the number fields are text until the screen parses them on save.
 */
export interface DraftExercise {
  name: string;
  tips: string;
  sets: string;
  reps: string;
  rest: string;
}

export function blankExercise(): DraftExercise {
  return { name: "", tips: "", sets: "", reps: "", rest: "" };
}

/**
 * The form's values as a plan: names and tips trimmed, numbers through
 * `Number`. The service owns validation.
 */
export function draftToPlanInput(title: string, exercises: DraftExercise[]): PlanInput {
  return {
    title,
    exercises: exercises.map((ex) => ({
      name: ex.name.trim(),
      tips: ex.tips.trim() || undefined,
      sets: Number(ex.sets),
      reps: Number(ex.reps),
      restSecs: Number(ex.rest),
    })),
  };
}
