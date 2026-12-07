import type { PlanInput } from "@/services/types";

/**
 * One draft exercise of a plan being created (later edited). Every field is
 * a string: the number fields are text until the screen parses them on save.
 */
export interface DraftExercise {
  name: string;
  tips: string;
  /**
   * The tips the row was loaded with (Edit), absent on a new row. Blanking
   * tips that were shown clears them; a blank field on a new row leaves an
   * existing exercise's shared tips alone.
   */
  loadedTips?: string;
  /** The exercise's slider step, in weight units. */
  sliderStep: string;
  /**
   * Whether the user typed in the slider step field: a committed name then no
   * longer prefills it from the stored exercise.
   */
  sliderStepEdited: boolean;
  sets: string;
  reps: string;
  /** The RIR target, an integer 0..5 once parsed. */
  rir: string;
  rest: string;
}

/** The slider step a new row starts with. */
export const DEFAULT_DRAFT_SLIDER_STEP = "0.5";

export function blankExercise(): DraftExercise {
  return {
    name: "",
    tips: "",
    sliderStep: DEFAULT_DRAFT_SLIDER_STEP,
    sliderStepEdited: false,
    sets: "",
    reps: "",
    rir: "",
    rest: "",
  };
}

/**
 * The number typed in `text`, trimmed. Blank text is NaN, not `Number("")`'s
 * 0, so the service rejects it as missing instead of saving 0.
 */
export function parseRequiredNumber(text: string): number {
  const trimmed = text.trim();
  return trimmed === "" ? NaN : Number(trimmed);
}

/** The slider step typed in `text`, a decimal comma accepted; blank text is NaN. */
export function parseSliderStep(text: string): number {
  return parseRequiredNumber(text.replace(",", "."));
}

/**
 * The tips to send for a row: its trimmed text; when blank, `null` (clear)
 * if the row was loaded with tips, else `undefined` (keep whatever the
 * exercise has, as for a new row).
 */
function draftTips(ex: DraftExercise): string | null | undefined {
  const tips = ex.tips.trim();
  if (tips !== "") return tips;
  return ex.loadedTips !== undefined && ex.loadedTips.trim() !== "" ? null : undefined;
}

/**
 * The form's values as a plan: names and tips trimmed, numbers through
 * `Number` (the slider step through `parseSliderStep`, the RIR and the rest
 * through `parseRequiredNumber`, so a blank one is rejected rather than saved
 * as 0).
 * The service owns validation.
 */
export function draftToPlanInput(title: string, exercises: DraftExercise[]): PlanInput {
  return {
    title,
    exercises: exercises.map((ex) => ({
      name: ex.name.trim(),
      tips: draftTips(ex),
      sliderStep: parseSliderStep(ex.sliderStep),
      sets: Number(ex.sets),
      reps: Number(ex.reps),
      rir: parseRequiredNumber(ex.rir),
      restSecs: parseRequiredNumber(ex.rest),
    })),
  };
}
