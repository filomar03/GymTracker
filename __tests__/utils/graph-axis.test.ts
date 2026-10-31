import { weightAxis } from "@/utils/graph-axis";

describe("weightAxis", () => {
  test.each([
    [62, 60],
    [61.25, 60],
    [60, 55],
    [59.9999999, 55],
    [5, 0],
    [3, 0],
    [0, 0],
  ])("U-22 R-CMP-GRAPH-3: a lowest average of %d starts the axis at %d", (lowest, min) => {
    expect(weightAxis(lowest, 100).min).toBe(min);
  });

  test.each([
    [53.75, 55],
    [50, 55],
    [4.99, 5],
    [0, 5],
    [5, 10],
  ])("U-22 R-CMP-GRAPH-3: a heaviest weight of %d tops the axis at %d", (heaviest, max) => {
    expect(weightAxis(0, heaviest).max).toBe(max);
  });

  test("U-22 R-CMP-GRAPH-3: min is below max for every pair, including an all-zero exercise", () => {
    expect(weightAxis(0, 0)).toEqual({ min: 0, max: 5 });
    for (const lowest of [0, 0.5, 3, 5, 59.9999999, 60, 62, 1000]) {
      for (const extra of [0, 0.25, 1, 5, 40]) {
        const { min, max } = weightAxis(lowest, lowest + extra);
        expect(min).toBeLessThan(max);
      }
    }
  });
});
