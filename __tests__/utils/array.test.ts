import { moveItem, updateAt } from "@/utils/array";

describe("array helpers", () => {
  test("U-01: updateAt replaces one item and never mutates its input", () => {
    const items = [1, 2, 3];
    expect(updateAt(items, 1, (n) => n * 10)).toEqual([1, 20, 3]);
    expect(updateAt(items, 9, (n) => n * 10)).toEqual([1, 2, 3]);
    expect(items).toEqual([1, 2, 3]);
  });

  test("U-01: moveItem moves first to last, last to first and stays put on the same index, never mutating", () => {
    const items = ["a", "b", "c"];
    expect(moveItem(items, 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveItem(items, 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveItem(items, 1, 1)).toEqual(["a", "b", "c"]);
    expect(items).toEqual(["a", "b", "c"]);
  });
});
