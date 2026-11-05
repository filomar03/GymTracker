/** Steps on each side of the seed in a seeded slider. */
export const SLIDER_STEPS_EACH_SIDE = 10;

/** The step used when an exercise's stored step is unusable (≤ 0, not finite). */
export const DEFAULT_SLIDER_STEP = 0.5;

/** Range and step of a slider without a seed (no history, or seed 0). */
const UNSEEDED = { min: 0, max: 100, step: 1 } as const;

/** Slider range and step, as `sliderRange` returns them. */
export interface SliderRange {
  min: number;
  max: number;
  step: number;
}

/** Rounded to 3 decimals, so step arithmetic leaves no float noise. */
function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * The tracking slider around `seed` for an exercise whose slider step is
 * `step`: seed ± 10 steps, the lower bound clamped at 0, in steps of `step`.
 * Without a seed (0 or less) it is 0 … 100 in steps of 1, whatever `step`.
 * An unusable `step` counts as 0.5. Pure; the service builds each set's
 * bounds with it and the tracking screen recomputes them for typed seeds.
 */
export function sliderRange(seed: number, step: number): SliderRange {
  if (!(seed > 0)) return { ...UNSEEDED };
  const usable = Number.isFinite(step) && step > 0 ? step : DEFAULT_SLIDER_STEP;
  const span = SLIDER_STEPS_EACH_SIDE * usable;
  return {
    min: round3(Math.max(0, seed - span)),
    max: round3(seed + span),
    step: usable,
  };
}

/**
 * Number of step positions from `min` to `max`, the last one landing on
 * `max`: the native slider's own count (`ceil((max − min) / step)`).
 */
function totalSteps({ min, max, step }: SliderRange): number {
  return max > min && step > 0 ? Math.ceil((max - min) / step) : 0;
}

/**
 * The slider value under a finger at `x` (dp from the slider's left edge) on
 * a slider `width` dp wide whose track runs `inset` dp in from each edge.
 * Mirrors the native control's grid: positions `min + k × step`, the last one
 * being `max` even when `max` is off the grid; outside the track it clamps.
 */
export function sliderValueAt(x: number, width: number, inset: number, range: SliderRange): number {
  const track = width - 2 * inset;
  const total = totalSteps(range);
  if (!(track > 0) || total === 0) return range.min;
  const fraction = Math.min(1, Math.max(0, (x - inset) / track));
  const k = Math.round(fraction * total);
  return k === total ? range.max : round3(range.min + k * range.step);
}

/** Where `value` sits on that slider, in dp from its left edge: the inverse of `sliderValueAt`. */
export function sliderXOf(value: number, width: number, inset: number, range: SliderRange): number {
  const total = totalSteps(range);
  if (total === 0) return inset;
  const k = value >= range.max ? total : Math.round((value - range.min) / range.step);
  return inset + (Math.min(total, Math.max(0, k)) / total) * (width - 2 * inset);
}
