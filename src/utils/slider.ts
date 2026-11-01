/** Slider range with an empty seed: 0 cannot be scaled by ± 50 %. */
const ZERO_SEED_MAX = 100;

/**
 * The tracking slider's range around a seed: seed ± 50 %, or 0 … 100 for a
 * zero seed. Pure; the tracking screen uses it for seeds typed on screen.
 */
export function sliderRange(seed: number): { min: number; max: number } {
  return seed > 0 ? { min: seed * 0.5, max: seed * 1.5 } : { min: 0, max: ZERO_SEED_MAX };
}
