import { monthGrid } from "@/components/month-calendar";
import { Spacing } from "@/constants/theme";
import type { ExerciseProgressPoint, SessionReplay } from "@/services/types";
import { moveItem } from "@/utils/array";
import { placeTooltips } from "@/utils/graph-layout";
import { aggregateHistory } from "@/utils/graph-points";
import { listHeight, measuredHeights, reorderOffsets, slotTops } from "@/utils/reorder";
import { dateProblem, diff, pickedInstant, toDraft } from "@/utils/replay-draft";

import { at } from "../../test/time";

const GAP = Spacing.two;
const START = "2026-10-21T10:00:00.000Z";
const END = "2026-10-21T11:02:33.456Z";
const NOW = "2026-10-30T12:00:00.000Z";

describe("plan form slot math", () => {
  test("U-14 R-CREATE-2: slotTops stacks variable heights with the list gap", () => {
    expect(slotTops([])).toEqual([]);
    expect(slotTops([100])).toEqual([0]);
    expect(slotTops([100, 50, 70])).toEqual([0, 100 + GAP, 150 + 2 * GAP]);
  });

  test("U-14 R-CREATE-2: listHeight covers 0, 1 and n rows", () => {
    expect(listHeight([])).toBe(0);
    expect(listHeight([100])).toBe(100);
    expect(listHeight([100, 50, 70])).toBe(220 + 2 * GAP);
  });

  test("U-14 R-CREATE-2: measuredHeights is null until every height is known", () => {
    expect(measuredHeights([], 1)).toBeNull();
    const partly: number[] = [];
    partly[1] = 50;
    expect(measuredHeights(partly, 2)).toBeNull();
    expect(measuredHeights([100, 50], 2)).toEqual([100, 50]);
    expect(measuredHeights([100, 50, 70], 2)).toEqual([100, 50]);
    expect(measuredHeights([], 0)).toEqual([]);
  });

  test.each([
    ["down", [100, 50, 70, 30], 0, 2],
    ["up", [100, 50, 70, 30], 3, 1],
    ["one step", [100, 50, 70, 30], 1, 2],
    ["nowhere", [100, 50, 70, 30], 2, 2],
  ])("U-14 R-CREATE-2: reorderOffsets reproduces moveItem's layout moving %s", (_name, heights, from, to) => {
    const offsets = reorderOffsets(heights, from, to);
    const tops = slotTops(heights);
    const order = moveItem(heights.map((_, i) => i), from, to);
    const reordered = slotTops(order.map((i) => heights[i]));
    order.forEach((row, position) => {
      expect(tops[row] + offsets[row]).toBe(reordered[position]);
    });
  });
});

describe("tooltip placement", () => {
  const area = { left: 50, right: 350, top: 10, bottom: 150 };
  const HEIGHT = 30;
  const GAP_TO_DOT = 3;

  test("U-15 R-CMP-GRAPH-7: above by default, right above the dot", () => {
    expect(placeTooltips(200, 100, 100, 3, 1, false, area)).toEqual({
      left: 200 - 38,
      top: 100 - 3 - GAP_TO_DOT - HEIGHT,
      height: HEIGHT,
    });
  });

  test("U-15 R-CMP-GRAPH-7: below when preferred", () => {
    expect(placeTooltips(200, 50, 50, 3, 1, true, area).top).toBe(50 + 3 + GAP_TO_DOT);
  });

  test("U-15 R-CMP-GRAPH-7: switches side when it does not fit", () => {
    expect(placeTooltips(200, 20, 20, 3, 1, false, area).top).toBe(20 + 3 + GAP_TO_DOT);
    expect(placeTooltips(200, 145, 145, 3, 1, true, area).top).toBe(145 - 3 - GAP_TO_DOT - HEIGHT);
  });

  test("U-15 R-CMP-GRAPH-7: pins to the side with more room when neither fits", () => {
    const short = { ...area, top: 0, bottom: 70 };
    expect(placeTooltips(200, 15, 50, 3, 1, false, short).top).toBe(70 - HEIGHT);
    const moreAbove = { ...area, top: 0, bottom: 72 };
    expect(placeTooltips(200, 28, 60, 3, 1, false, moreAbove).top).toBe(0);
  });

  test("U-15 R-CMP-GRAPH-7: clamps horizontally at both edges", () => {
    expect(placeTooltips(55, 100, 100, 3, 1, false, area).left).toBe(area.left);
    expect(placeTooltips(345, 100, 100, 3, 1, false, area).left).toBe(area.right - 76);
  });

  test("U-15 R-CMP-GRAPH-7: a plot shorter than the block pins to the top", () => {
    const tiny = { ...area, top: 10, bottom: 30 };
    expect(placeTooltips(200, 20, 20, 3, 1, false, tiny).top).toBe(10);
  });

  test("U-15 R-CMP-GRAPH-7: a 2-tooltip stack has the stacked height", () => {
    expect(placeTooltips(200, 100, 110, 3, 2, false, area).height).toBe(2 * HEIGHT + 4);
    expect(placeTooltips(200, 100, 110, 3, 2, false, area).top).toBe(100 - 3 - GAP_TO_DOT - (2 * HEIGHT + 4));
  });

  test("U-15 R-CMP-GRAPH-7: every placement stays entirely inside the plot area", () => {
    for (const cx of [0, 55, 200, 345, 400]) {
      for (const y of [10, 40, 80, 120, 150]) {
        for (const count of [1, 2]) {
          for (const below of [false, true]) {
            const { left, top, height } = placeTooltips(cx, y, y, 3, count, below, area);
            expect(left).toBeGreaterThanOrEqual(area.left);
            expect(left + 76).toBeLessThanOrEqual(area.right);
            expect(top).toBeGreaterThanOrEqual(area.top);
            expect(top + height).toBeLessThanOrEqual(area.bottom);
          }
        }
      }
    }
  });
});

describe("aggregateHistory", () => {
  const point = (planVersionId: number, date: string, weight: number, setIdx = 1, reps = 8): ExerciseProgressPoint => ({
    planVersionId,
    date,
    setIdx,
    reps,
    weight,
  });

  test("U-16 R-CMP-GRAPH-1: one point per version@start, with a rep-weighted average, the max and the own flag", () => {
    expect(
      aggregateHistory(
        [
          point(1, "2026-01-01T10:00:00.000Z", 60),
          point(1, "2026-01-01T10:00:00.000Z", 70, 2),
          point(1, "2026-01-01T10:00:00.000Z", 80, 3),
          point(2, "2026-01-08T10:00:00.000Z", 90),
        ],
        2,
      ),
    ).toEqual([
      { date: "2026-01-01T10:00:00.000Z", average: 70, max: 80, own: false },
      { date: "2026-01-08T10:00:00.000Z", average: 90, max: 90, own: true },
    ]);
    expect(aggregateHistory([], 1)).toEqual([]);
  });

  test("U-16 R-CMP-GRAPH-1: the average is weighted by reps", () => {
    const [session] = aggregateHistory(
      [
        point(1, "2026-01-01T10:00:00.000Z", 100, 1, 10),
        point(1, "2026-01-01T10:00:00.000Z", 100, 2, 10),
        point(1, "2026-01-01T10:00:00.000Z", 120, 3, 2),
      ],
      1,
    );
    expect(session.average).toBeCloseTo(2240 / 22);
    expect(session.max).toBe(120);
  });

  test("U-16 R-CMP-GRAPH-1: 0 weights count", () => {
    expect(
      aggregateHistory([point(1, "2026-01-01T10:00:00.000Z", 0), point(1, "2026-01-01T10:00:00.000Z", 10, 2)], 1),
    ).toEqual([{ date: "2026-01-01T10:00:00.000Z", average: 5, max: 10, own: true }]);
    expect(
      aggregateHistory(
        [point(1, "2026-01-01T10:00:00.000Z", 0, 1, 12), point(1, "2026-01-01T10:00:00.000Z", 20, 2, 4)],
        1,
      ),
    ).toEqual([{ date: "2026-01-01T10:00:00.000Z", average: 5, max: 20, own: true }]);
  });

  test("U-16 R-CMP-GRAPH-1: two sessions on one version with an identical start merge (characterization)", () => {
    const merged = aggregateHistory(
      [
        point(1, "2026-01-01T10:00:00.000Z", 10),
        point(1, "2026-01-01T10:00:00.000Z", 20),
      ],
      1,
    );
    expect(merged).toHaveLength(1);
    expect(merged[0].average).toBe(15);
  });
});

describe("monthGrid", () => {
  test("U-17 R-CMP-CALENDAR: leading blanks with Monday first", () => {
    const grid = monthGrid(2026, 10);
    expect(grid[0]).toEqual([null, null, null, 1, 2, 3, 4]);
    expect(grid[grid.length - 1].filter((day) => day !== null).pop()).toBe(31);
  });

  test("U-17 R-CMP-CALENDAR: a month starting on Monday has no blanks, and on Sunday has 6", () => {
    expect(monthGrid(2026, 6)[0]).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(monthGrid(2026, 11)[0]).toEqual([null, null, null, null, null, null, 1]);
  });

  test("U-17 R-CMP-CALENDAR: February 2028 has 29 days", () => {
    expect(monthGrid(2028, 2).flat().filter((day) => day !== null)).toHaveLength(29);
    expect(monthGrid(2026, 2).flat().filter((day) => day !== null)).toHaveLength(28);
  });

  test("U-17 R-CMP-CALENDAR: every row is padded to 7", () => {
    for (let month = 1; month <= 12; month++) {
      for (const row of monthGrid(2026, month)) expect(row).toHaveLength(7);
    }
  });
});

describe("Replay draft", () => {
  const replay: SessionReplay = {
    planId: 1,
    workoutTitle: "Push",
    startedAt: START,
    endedAt: END,
    exercises: [
      {
        exerciseId: 1,
        name: "Bench",
        feedback: "ok",
        sets: [
          { setIdx: 1, reps: 8, weight: 62.123 },
          { setIdx: 2, reps: 8, weight: 60 },
        ],
      },
      { exerciseId: 2, name: "Squat", feedback: null, sets: [{ setIdx: 1, reps: 5, weight: 100 }] },
    ],
  };
  const editable = () => toDraft(replay);

  test("U-18 R-SESS-4: an unchanged draft has no changes, and the weight is unrounded", () => {
    expect(editable().exercises[0].sets[0].weight).toBe("62.123");
    expect(diff(replay, editable())).toEqual({ sets: [], feedback: [] });
  });

  test("U-18 R-SESS-4: only changed fields are reported", () => {
    const draft = editable();
    draft.exercises[0].sets[1].reps = "9";
    draft.exercises[1].sets[0].weight = "105.5";
    draft.exercises[0].feedback = "better";
    expect(diff(replay, draft)).toEqual({
      sets: [
        { exercise: 0, setIdx: 2, reps: 9 },
        { exercise: 1, setIdx: 1, weight: 105.5 },
      ],
      feedback: [{ exercise: 0, text: "better" }],
    });
  });

  test.each([
    ["reps", "", "Bench, set 1: reps must be a whole number of at least 0."],
    ["reps", "  ", "Bench, set 1: reps must be a whole number of at least 0."],
    ["reps", "1.5", "Bench, set 1: reps must be a whole number of at least 0."],
    ["reps", "-1", "Bench, set 1: reps must be a whole number of at least 0."],
    ["weight", "", "Bench, set 1: weight must be a number of at least 0."],
    ["weight", "abc", "Bench, set 1: weight must be a number of at least 0."],
    ["weight", "-1", "Bench, set 1: weight must be a number of at least 0."],
  ] as const)("U-18 R-SESS-4: %s %j gives the exact message", (field, text, message) => {
    const draft = editable();
    draft.exercises[0].sets[0][field] = text;
    expect(diff(replay, draft)).toBe(message);
  });

  test("U-18 R-SESS-4: whitespace feedback becomes null, and an unchanged null is not reported", () => {
    const draft = editable();
    draft.exercises[0].feedback = "   ";
    draft.exercises[1].feedback = "  ";
    expect(diff(replay, draft)).toEqual({ sets: [], feedback: [{ exercise: 0, text: null }] });
  });

  test("U-25 R-SESS-4: a picked moment is the new instant, in the stored form", () => {
    expect(pickedInstant(START, new Date("2026-10-20T18:00:00.000+01:00"))).toBe("2026-10-20T17:00:00.000Z");
  });

  test("U-25 R-SESS-4: picking the minute already stored keeps the stored text, seconds included", () => {
    expect(pickedInstant(END, new Date("2026-10-21T11:02:00.000Z"))).toBe(END);
  });

  test("U-26 R-SESS-4: changed dates are reported and untouched ones are not", () => {
    expect(diff(replay, { ...editable(), startedAt: "2026-10-20T10:00:00.000Z" })).toEqual({
      sets: [],
      feedback: [],
      startedAt: "2026-10-20T10:00:00.000Z",
    });
    expect(diff(replay, { ...editable(), endedAt: "2026-10-21T12:00:00.000Z" })).toEqual({
      sets: [],
      feedback: [],
      endedAt: "2026-10-21T12:00:00.000Z",
    });
    expect(diff(replay, editable())).not.toHaveProperty("startedAt");
    expect(diff(replay, editable())).not.toHaveProperty("endedAt");
  });

  test("U-26 R-SESS-4: a session in progress reports no end", () => {
    const inProgress = { ...replay, endedAt: null };
    expect(diff(inProgress, toDraft(inProgress))).toEqual({ sets: [], feedback: [] });
  });

  test("U-27 R-SESS-4: an end before the start gives the exact reason", () => {
    at(NOW);
    expect(dateProblem(replay, { ...editable(), endedAt: "2026-10-21T09:59:00.000Z" })).toBe(
      "A session cannot end before it started.",
    );
    expect(dateProblem(replay, { ...editable(), startedAt: "2026-10-21T12:00:00.000Z" })).toBe(
      "A session cannot end before it started.",
    );
  });

  test("U-27 R-SESS-4: an end after now gives the exact reason, and an end at now is fine", () => {
    at(NOW);
    expect(dateProblem(replay, { ...editable(), endedAt: "2026-10-30T12:00:00.001Z" })).toBe(
      "The end cannot be in the future.",
    );
    expect(dateProblem(replay, { ...editable(), endedAt: NOW })).toBeNull();
  });

  test("U-27 R-SESS-4: an end equal to the start is fine", () => {
    at(NOW);
    expect(dateProblem(replay, { ...editable(), endedAt: START })).toBeNull();
  });

  test("U-27 R-SESS-4: untouched dates are not checked, even when the clock is before them", () => {
    at("2026-01-01T00:00:00.000Z");
    expect(dateProblem(replay, editable())).toBeNull();
  });

  test("U-27 R-SESS-4: for a session in progress only a changed start after now is checked", () => {
    at(NOW);
    const inProgress = { ...replay, endedAt: null };
    expect(dateProblem(inProgress, { ...toDraft(inProgress), startedAt: NOW })).toBeNull();
    expect(dateProblem(inProgress, { ...toDraft(inProgress), startedAt: "2026-10-30T12:00:00.001Z" })).toBe(
      "The start cannot be in the future.",
    );
    // An untouched start is never checked, even when the clock is before it.
    at("2026-01-01T00:00:00.000Z");
    expect(dateProblem(inProgress, toDraft(inProgress))).toBeNull();
  });
});
