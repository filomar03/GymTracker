import { CUT_FACTOR, CUT_MIN_DAYS, CUT_MIN_OPTIONS, layoutTimeline, nearestIndex } from "@/utils/graph-time";

const DAY = 86_400_000;
const BASE = Date.UTC(2026, 0, 1);

/** Session starts from the gaps between them, in days. */
function fromGaps(gaps: number[]): number[] {
  const times = [BASE];
  for (const gap of gaps) times.push(times[times.length - 1] + gap * DAY);
  return times;
}

const fromDays = (days: number[]) => days.map((day) => BASE + day * DAY);

/** x as multiples of one unit of the laid-out total, to compare without float noise. */
const inUnits = (x: number[], total: number) => x.map((value) => Math.round(value * total * 1e6) / 1e6);

describe("layoutTimeline", () => {
  test("U-19 R-CMP-GRAPH-10: days 0, 1, 2 and 10 sit at 0, 0.1, 0.2 and 1, with no cut", () => {
    const { x, cuts } = layoutTimeline(fromDays([0, 1, 2, 10]), { cut: true });
    expect(inUnits(x, 10)).toEqual([0, 1, 2, 10]);
    expect(cuts).toEqual([]);
  });

  test("U-19 R-CMP-GRAPH-11: a 90-day pause in a weekly rhythm is cut as wide as a weekly gap", () => {
    const { x, cuts } = layoutTimeline(fromGaps([7, 7, 90, 7, 7]), { cut: true });
    expect(cuts).toEqual([2]);
    expect(inUnits(x, 35)).toEqual([0, 7, 14, 21, 28, 35]);
  });

  test("U-19 R-CMP-GRAPH-11: a 21-day gap in a weekly rhythm is not cut (limit max(14, 28))", () => {
    expect(layoutTimeline(fromGaps([7, 7, 21, 7, 7]), { cut: true }).cuts).toEqual([]);
  });

  test("U-19 R-CMP-GRAPH-11: in a 2-day rhythm a 10-day gap is not cut, and a 40-day gap is cut to 2 days", () => {
    expect(layoutTimeline(fromGaps([2, 2, 10, 2, 2]), { cut: true }).cuts).toEqual([]);
    const { x, cuts } = layoutTimeline(fromGaps([2, 2, 40, 2, 2]), { cut: true });
    expect(cuts).toEqual([2]);
    expect(inUnits(x, 10)).toEqual([0, 2, 4, 6, 8, 10]);
  });

  test("U-19 R-CMP-GRAPH-11: with cutMinDays 7, a 2-day rhythm cuts a 10-day gap but not a 7-day one", () => {
    const tenDays = layoutTimeline(fromGaps([2, 2, 10, 2, 2]), { cut: true, cutMinDays: 7 });
    expect(tenDays.cuts).toEqual([2]);
    expect(inUnits(tenDays.x, 10)).toEqual([0, 2, 4, 6, 8, 10]);
    expect(layoutTimeline(fromGaps([2, 2, 7, 2, 2]), { cut: true, cutMinDays: 7 }).cuts).toEqual([]);
  });

  test.each(CUT_MIN_OPTIONS)("U-19 R-CMP-GRAPH-11: with cutMinDays %d, three sessions or fewer have no cut", (cutMinDays) => {
    for (const gaps of [[], [400], [1, 400], [400, 1]]) {
      expect(layoutTimeline(fromGaps(gaps), { cut: true, cutMinDays }).cuts).toEqual([]);
    }
  });

  test("U-19 R-CMP-GRAPH-11: gaps of a few hours make the typical gap that median, with no floor", () => {
    const hours = 6 / 24;
    expect(layoutTimeline(fromGaps([hours, hours, 5, hours, hours]), { cut: true }).cuts).toEqual([]);
    const { x, cuts } = layoutTimeline(fromGaps([hours, hours, 20, hours, hours]), { cut: true });
    expect(cuts).toEqual([2]);
    expect(inUnits(x, 5)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  test("U-19 R-CMP-GRAPH-11: a rhythm of about 40 days has no cut", () => {
    expect(layoutTimeline(fromGaps([40, 41, 39, 40]), { cut: true }).cuts).toEqual([]);
  });

  test("U-19 R-CMP-GRAPH-11: three sessions or fewer never cut, whatever the gaps", () => {
    expect(layoutTimeline(fromGaps([1, 365]), { cut: true }).cuts).toEqual([]);
    expect(layoutTimeline(fromGaps([365]), { cut: true }).cuts).toEqual([]);
  });

  test("U-19 R-CMP-GRAPH-11: an even number of gaps uses the mean of the two middle ones", () => {
    const { x, cuts } = layoutTimeline(fromGaps([2, 4, 6, 100]), { cut: true });
    expect(cuts).toEqual([3]);
    expect(inUnits(x, 17)).toEqual([0, 2, 6, 12, 17]);
  });

  test("U-19 R-CMP-GRAPH-11: the limit is strict", () => {
    expect(layoutTimeline(fromGaps([7, 7, 28, 7, 7]), { cut: true }).cuts).toEqual([]);
    expect(layoutTimeline(fromGaps([7, 7, 29, 7, 7]), { cut: true }).cuts).toEqual([2]);
    expect(layoutTimeline(fromGaps([7, 7, 29, 7, 7]), { cut: true, cutMinDays: 30 }).cuts).toEqual([]);
  });

  test("U-19 R-CMP-GRAPH-11: four sessions are the smallest timeline that can cut", () => {
    expect(layoutTimeline(fromGaps([7, 90, 7]), { cut: true }).cuts).toEqual([1]);
  });

  test("U-19 R-CMP-GRAPH-11: the first gap and the last gap can be cut", () => {
    expect(layoutTimeline(fromGaps([90, 7, 7]), { cut: true }).cuts).toEqual([0]);
    expect(layoutTimeline(fromGaps([7, 7, 90]), { cut: true }).cuts).toEqual([2]);
  });

  test("U-19 R-CMP-GRAPH-11: several long gaps are all cut, ascending", () => {
    const { x, cuts } = layoutTimeline(fromGaps([7, 90, 7, 7, 90, 7, 7]), { cut: true });
    expect(cuts).toEqual([1, 4]);
    expect(inUnits(x, 49)).toEqual([0, 7, 14, 21, 28, 35, 42, 49]);
  });

  test("U-19 R-CMP-GRAPH-11: cut false lays every gap at its true width and returns no cut", () => {
    const { x, cuts } = layoutTimeline(fromGaps([7, 7, 90, 7, 7]), { cut: false });
    expect(cuts).toEqual([]);
    expect(inUnits(x, 118)).toEqual([0, 7, 14, 104, 111, 118]);
  });

  test("U-19 R-CMP-GRAPH-10: one session, or every session at the same instant, sits at 0.5, and no sessions give []", () => {
    expect(layoutTimeline([BASE], { cut: true })).toEqual({ x: [0.5], cuts: [] });
    expect(layoutTimeline([BASE, BASE, BASE], { cut: true })).toEqual({ x: [0.5, 0.5, 0.5], cuts: [] });
    expect(layoutTimeline([], { cut: true })).toEqual({ x: [], cuts: [] });
  });

  test("U-19 R-CMP-GRAPH-10: x never decreases, starts at exactly 0 and ends at exactly 1", () => {
    for (const gaps of [[1], [7, 7, 90, 7, 7], [0, 3, 0, 8], [1.5, 200, 0.25, 3, 90, 2]]) {
      const { x } = layoutTimeline(fromGaps(gaps), { cut: true });
      expect(x[0]).toBe(0);
      expect(x[x.length - 1]).toBe(1);
      x.slice(1).forEach((value, i) => expect(value).toBeGreaterThanOrEqual(x[i]));
    }
  });

  test("U-19 R-CMP-GRAPH-11: the constants are the spec's", () => {
    expect(CUT_MIN_DAYS).toBe(14);
    expect(CUT_FACTOR).toBe(4);
    expect(CUT_MIN_OPTIONS).toEqual([7, 14, 30, 60]);
  });
});

describe("nearestIndex", () => {
  const x = [0, 0.1, 0.5, 1];

  test("U-20 R-CMP-GRAPH-7: the nearest position on uneven spacing", () => {
    expect(nearestIndex(x, 0.04)).toBe(0);
    expect(nearestIndex(x, 0.06)).toBe(1);
    expect(nearestIndex(x, 0.29)).toBe(1);
    expect(nearestIndex(x, 0.31)).toBe(2);
  });

  test("U-20 R-CMP-GRAPH-7: an exact tie picks the later index", () => {
    expect(nearestIndex([0, 0.5, 1], 0.25)).toBe(1);
    expect(nearestIndex([0, 0.5, 1], 0.75)).toBe(2);
  });

  test("U-20 R-CMP-GRAPH-7: several sessions at the same x pick the last", () => {
    expect(nearestIndex([0.5, 0.5, 0.5], 0.5)).toBe(2);
    expect(nearestIndex([0, 0.5, 0.5, 1], 0.5)).toBe(2);
  });

  test("U-20 R-CMP-GRAPH-9: one position gives 0, and fractions outside 0..1 give the ends", () => {
    expect(nearestIndex([0.5], 0.9)).toBe(0);
    expect(nearestIndex(x, -0.3)).toBe(0);
    expect(nearestIndex(x, 1.7)).toBe(3);
  });
});
