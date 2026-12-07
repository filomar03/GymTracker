import { seriesPaths } from "@/utils/graph-layout";

/** A segment of a path as `[x0, y0, c1x, c1y, c2x, c2y, x1, y1]`. */
function segments(d: string): number[][] {
  return [...d.matchAll(/M([^C]+)|C([^\sC]+) ([^\sC]+) ([^\sC]+)/g)].reduce<number[][]>((all, match) => {
    if (match[1] !== undefined) {
      all.push(match[1].split(",").map(Number));
    } else {
      const start = all[all.length - 1].slice(-2);
      all.push([...start, ...[match[2], match[3], match[4]].flatMap((pair) => pair.split(",").map(Number))]);
    }
    return all;
  }, []);
}

const curves = (d: string) => segments(d).filter((s) => s.length === 8);

describe("seriesPaths smoothing", () => {
  const xy: [number, number][] = [
    [0, 100],
    [50, 60],
    [100, 80],
    [150, 20],
    [200, 20],
  ];

  test("U-33: the curve passes through every point, ends included, with cubic segments", () => {
    const matches = xy.map(() => true);
    const { solid, dotted } = seriesPaths(xy, matches);
    expect(dotted).toBe("");
    expect(solid).toContain("C");
    expect(solid).not.toContain("L");
    const found = curves(solid);
    expect(found).toHaveLength(xy.length - 1);
    found.forEach((s, i) => {
      expect([s[0], s[1]]).toEqual(xy[i]);
      expect([s[6], s[7]]).toEqual(xy[i + 1]);
    });
  });

  test("U-33: the curve never rises above or falls below the points it joins", () => {
    const { solid } = seriesPaths(xy, xy.map(() => true));
    for (const s of curves(solid)) {
      const [low, high] = [Math.min(s[1], s[7]), Math.max(s[1], s[7])];
      expect(s[3]).toBeGreaterThanOrEqual(low - 0.01);
      expect(s[3]).toBeLessThanOrEqual(high + 0.01);
      expect(s[5]).toBeGreaterThanOrEqual(low - 0.01);
      expect(s[5]).toBeLessThanOrEqual(high + 0.01);
    }
  });

  test("U-33: solid and dotted segments are split as before and consecutive ones share a subpath", () => {
    const { solid, dotted } = seriesPaths(xy, [true, true, true, false, false]);
    expect(solid.match(/M/g)).toHaveLength(1);
    expect(curves(solid)).toHaveLength(2);
    expect(dotted.match(/M/g)).toHaveLength(1);
    expect(curves(dotted)).toHaveLength(2);
  });

  test("U-33: two points give one segment and one point gives nothing", () => {
    expect(curves(seriesPaths(xy.slice(0, 2), [true, true]).solid)).toHaveLength(1);
    expect(seriesPaths(xy.slice(0, 1), [true])).toEqual({ solid: "", dotted: "" });
  });
});
