/**
 * Weight scale of the progress graphs: the range of the y axis, in multiples
 * of 5 kg. Pure, so it can be tested without rendering.
 */

const STEP = 5;

/**
 * Range of the axis for the lowest average and the heaviest weight plotted:
 * `min` is the multiple of 5 strictly below `lowestAverage`, never below 0, and
 * `max` the multiple of 5 strictly above `heaviest`, so `min < max`. The average
 * is rounded to the stored 3 decimals first, so 59.9999999 counts as 60.
 */
export function weightAxis(lowestAverage: number, heaviest: number): { min: number; max: number } {
  const lowest = Math.round(lowestAverage * 1000) / 1000;
  return {
    min: Math.max(0, (Math.ceil(lowest / STEP) - 1) * STEP),
    max: (Math.floor(heaviest / STEP) + 1) * STEP,
  };
}
