import { pad2, stepHour, stepMinute } from "@/utils/time-step";

describe("time stepping", () => {
  test("U-34: the hour steps by one and wraps past midnight both ways", () => {
    expect(stepHour(10, 1)).toBe(11);
    expect(stepHour(23, 1)).toBe(0);
    expect(stepHour(0, -1)).toBe(23);
    expect(stepHour(5, -1)).toBe(4);
  });

  test("U-34: the minute wraps within the hour and never carries into it", () => {
    expect(stepMinute(30, 1)).toBe(31);
    expect(stepMinute(59, 1)).toBe(0);
    expect(stepMinute(0, -1)).toBe(59);
  });

  test("U-34: numbers are padded to two digits", () => {
    expect([pad2(0), pad2(5), pad2(12)]).toEqual(["00", "05", "12"]);
  });
});
