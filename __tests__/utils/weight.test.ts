import { formatWeight, parseWeight } from "@/utils/weight";

describe("weights", () => {
  test.each([
    [62.5, "62.5"],
    [60, "60"],
    [0, "0"],
    [-0, "0"],
    [1.25, "1.25"],
    [1.125, "1.125"],
  ])("U-06 R-SESS-2: formatWeight(%d) is %s", (weight, text) => {
    expect(formatWeight(weight)).toBe(text);
  });

  test.each([
    ["", null],
    ["  ", null],
    ["abc", null],
    ["-1", null],
    ["0", 0],
    [" 2 ", 2],
    ["1,5", 1.5],
    ["1,5,5", null],
    ["Infinity", null],
  ])("U-07 R-TRK-6 R-SESS-4: parseWeight(%j) is %j", (text, value) => {
    expect(parseWeight(text)).toBe(value);
  });

  test.each([
    ["1e3", 1000],
    ["0x10", 16],
  ])("U-07 SG-13: parseWeight(%j) is %j, because it uses Number()", (text, value) => {
    expect(parseWeight(text)).toBe(value);
  });
});
