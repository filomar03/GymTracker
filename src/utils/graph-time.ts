/**
 * Time scale of the progress graphs: sessions are placed by start time, and
 * long pauses are cut down to one typical gap so the sessions around them
 * stay readable. Pure, so it can be tested without rendering.
 */

const DAY_MS = 86_400_000;

/** A gap is cut only when longer than this many days (the default minimum cut)… */
export const CUT_MIN_DAYS = 14;
/** …and longer than this many typical gaps. */
export const CUT_FACTOR = 4;
/** The minimum cuts the user can choose, in days. */
export const CUT_MIN_OPTIONS = [7, 14, 30, 60];

export interface Timeline {
  /** Each session's horizontal position, as a fraction 0..1 of the plot width. */
  x: number[];
  /** Indices `i` whose gap to session `i + 1` is cut, ascending. */
  cuts: number[];
}

/** Median of a non-empty list; the mean of the two middle values for an even count. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Positions of sessions started at `times` (ms, oldest first), linear in time.
 * The typical gap is the median gap in days; with `cut`, a gap longer than
 * `max(cutMinDays, CUT_FACTOR × typical)` is cut: it is laid out one typical
 * gap wide and listed in `cuts`. With two gaps or fewer nothing can be cut. A
 * single session, or sessions that all started at the same instant, are placed
 * at 0.5.
 */
export function layoutTimeline(
  times: number[],
  { cut, cutMinDays = CUT_MIN_DAYS }: { cut: boolean; cutMinDays?: number },
): Timeline {
  const gaps = times.slice(1).map((t, i) => (t - times[i]) / DAY_MS);
  const typical = gaps.length > 0 ? median(gaps) : 0;
  const limit = Math.max(cutMinDays, CUT_FACTOR * typical);
  const isCut = gaps.map((gap) => cut && gap > limit);
  const offsets = [0];
  gaps.forEach((gap, i) => offsets.push(offsets[i] + (isCut[i] ? typical : gap)));
  const total = offsets[offsets.length - 1];
  if (total === 0) return { x: times.map(() => 0.5), cuts: [] };
  return {
    x: offsets.map((offset) => offset / total),
    cuts: isCut.flatMap((c, i) => (c ? [i] : [])),
  };
}

/**
 * Index of the position in `x` (non-empty) nearest to `fraction`, the later
 * one on a tie. `fraction` may lie outside 0..1.
 */
export function nearestIndex(x: number[], fraction: number): number {
  let best = 0;
  for (let i = 1; i < x.length; i++) {
    if (Math.abs(x[i] - fraction) <= Math.abs(x[best] - fraction)) best = i;
  }
  return best;
}
