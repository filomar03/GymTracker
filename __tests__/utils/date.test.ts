import {
  durationSeconds,
  formatDuration,
  formatStartTime,
  addMonths,
  dateKey,
  atLocalDateTime,
  formatDateTime,
  formatFullDate,
  formatMinutes,
  formatStartedAt,
  localDateKey,
  localDayRange,
  localDaysRange,
  localMonthRange,
  lookaheadEnd,
  startOfLocalDay,
} from "@/utils/date";

import { at, withTimeZone, ZONES } from "../../test/time";

const HOUR = 3_600_000;
const spanHours = (range: { start: string; end: string }) => (Date.parse(range.end) - Date.parse(range.start)) / HOUR;

describe("local days", () => {
  test("U-02 R-SES-DAY: dateKey zero-pads", () => {
    expect(dateKey(2026, 3, 5)).toBe("2026-03-05");
    expect(dateKey(2026, 12, 31)).toBe("2026-12-31");
  });

  test("U-02 R-SES-DAY: localDateKey follows the time zone", async () => {
    const instant = "2026-10-28T23:30:00.000Z";
    await withTimeZone("Europe/Rome", () => expect(localDateKey(instant)).toBe("2026-10-29"));
    await withTimeZone("America/Los_Angeles", () => expect(localDateKey(instant)).toBe("2026-10-28"));
    await withTimeZone("UTC", () => expect(localDateKey(instant)).toBe("2026-10-28"));
  });

  test("U-44 R-SES-PROGRESS-READS: a bound past year 9999 sorts after every stored instant, and earlier bounds are plain ISO", async () => {
    await withTimeZone("UTC", () => {
      const last = "9999-12-31T23:59:59.999Z";
      for (const range of [localMonthRange(9999, 12), localDayRange(9999, 12, 31)!, localDaysRange(new Date(last), new Date(last))]) {
        expect(range.end > last).toBe(true);
        expect(range.end.startsWith("+")).toBe(false);
      }
      expect(localMonthRange(9999, 11)).toEqual({ start: "9999-11-01T00:00:00.000Z", end: "9999-12-01T00:00:00.000Z" });
    });
  });

  test("U-02 R-SES-DAY: localDayRange returns null for a day that does not exist", () => {
    expect(localDayRange(2026, 2, 30)).toBeNull();
    expect(localDayRange(2026, 13, 1)).toBeNull();
    expect(localDayRange(2026, 4, 31)).toBeNull();
    expect(localDayRange(2026, 2, 0)).toBeNull();
  });

  test.each([
    ["Europe/Rome", [2026, 3, 29], 23],
    ["Europe/Rome", [2026, 10, 25], 25],
    ["Europe/Rome", [2026, 10, 26], 24],
    ["America/Los_Angeles", [2026, 3, 8], 23],
    ["America/Los_Angeles", [2026, 11, 1], 25],
    ["America/Los_Angeles", [2026, 11, 2], 24],
  ] as const)("U-02 R-SES-DAY: in %s, the day %j spans %d hours", async (zone, [y, m, d], hours) => {
    await withTimeZone(zone, () => {
      expect(spanHours(localDayRange(y, m, d)!)).toBe(hours);
    });
  });

  test("U-02 R-SES-DAY: localDayRange runs from local midnight to the next local midnight", async () => {
    await withTimeZone("Europe/Rome", () => {
      expect(localDayRange(2026, 10, 29)).toEqual({
        start: "2026-10-28T23:00:00.000Z",
        end: "2026-10-29T23:00:00.000Z",
      });
    });
    await withTimeZone("America/Los_Angeles", () => {
      expect(localDayRange(2026, 10, 31)).toEqual({
        start: "2026-10-31T07:00:00.000Z",
        end: "2026-11-01T07:00:00.000Z",
      });
    });
  });

  test("U-02 R-SES-DAY: localMonthRange rolls December into January", async () => {
    await withTimeZone("UTC", () => {
      expect(localMonthRange(2026, 12)).toEqual({
        start: "2026-12-01T00:00:00.000Z",
        end: "2027-01-01T00:00:00.000Z",
      });
    });
    await withTimeZone("Europe/Rome", () => {
      expect(localMonthRange(2026, 12)).toEqual({
        start: "2026-11-30T23:00:00.000Z",
        end: "2026-12-31T23:00:00.000Z",
      });
    });
    await withTimeZone("America/Los_Angeles", () => {
      expect(localMonthRange(2026, 10)).toEqual({
        start: "2026-10-01T07:00:00.000Z",
        end: "2026-11-01T07:00:00.000Z",
      });
    });
  });

  test("U-02 R-SES-DAY: years 0 to 99 are kept as given", () => {
    expect(localDayRange(50, 6, 15)?.start.startsWith("0050-06-15")).toBe(true);
    expect(localMonthRange(0, 1).start.startsWith("0000-01-01")).toBe(true);
    expect(localDateKey("0099-02-03T12:00:00.000Z")).toBe("99-02-03");
  });
});

describe("display strings", () => {
  test("U-03: formatFullDate returns the long date, and '' for an invalid date", () => {
    expect(formatFullDate(new Date(2026, 9, 21))).toMatch(/^Wed,? 21 Oct 2026$/);
    expect(formatFullDate(new Date("nope"))).toBe("");
  });

  test.each([
    [0, "1 min"],
    [29, "1 min"],
    [90, "2 min"],
    [3600, "60 min"],
    [-30, "1 min"],
  ])("U-04 R-HOME-2: formatMinutes(%d) is %s (the card adds ' estimated duration')", (seconds, text) => {
    expect(formatMinutes(seconds)).toBe(text);
  });

  test("U-05 SG-4 R-CMP-RESUME: formatStartedAt says today, another day or another year", () => {
    at("2026-10-29T18:00:00.000Z");
    expect(formatStartedAt("2026-10-29T14:32:00.000Z")).toBe("Started today at 14:32");
    expect(formatStartedAt("2026-10-21T14:32:00.000Z")).toBe("Started 21 Oct, 14:32");
    expect(formatStartedAt("2025-10-21T14:32:00.000Z")).toBe("Started 21 Oct 2025, 14:32");
  });

  test("U-05 SG-4 R-CMP-RESUME: the label changes once the clock passes midnight", () => {
    at("2026-10-29T23:59:00.000Z");
    expect(formatStartedAt("2026-10-29T14:32:00.000Z")).toBe("Started today at 14:32");
    at("2026-10-30T00:00:00.000Z");
    expect(formatStartedAt("2026-10-29T14:32:00.000Z")).toBe("Started 29 Oct, 14:32");
  });
});

describe.each(ZONES)("graph windows in %s", (zone) => {
  const local = (...parts: [number, number, number, number?, number?]) =>
    new Date(parts[0], parts[1], parts[2], parts[3] ?? 0, parts[4] ?? 0);
  const parts = (date: Date) => [date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes()];

  test("U-21 R-SESS-3: addMonths clamps the day of the month and keeps the time of day", async () => {
    await withTimeZone(zone, () => {
      expect(parts(addMonths(local(2026, 7, 31, 9, 30), -6))).toEqual([2026, 1, 28, 9, 30]);
      expect(parts(addMonths(local(2028, 7, 31, 9, 30), -6))).toEqual([2028, 1, 29, 9, 30]);
      expect(parts(addMonths(local(2026, 9, 15, 9, 30), -6))).toEqual([2026, 3, 15, 9, 30]);
      expect(parts(addMonths(local(2026, 5, 15, 9, 30), -6))).toEqual([2025, 11, 15, 9, 30]);
      expect(parts(addMonths(local(2026, 10, 30, 9, 30), 3))).toEqual([2027, 1, 28, 9, 30]);
    });
  });

  test("U-21 R-SESS-3: lookaheadEnd is exactly the midpoint of the date and addMonths", async () => {
    await withTimeZone(zone, () => {
      const date = local(2026, 5, 15, 12);
      for (const months of [1, 2, 3, 6, 12]) {
        const end = addMonths(date, months).getTime();
        expect(lookaheadEnd(date, months).getTime()).toBe((date.getTime() + end) / 2);
      }
    });
  });

  test("U-21 R-SESS-3: startOfLocalDay returns local midnight of the same local day", async () => {
    await withTimeZone(zone, () => {
      expect(parts(startOfLocalDay(local(2026, 9, 21, 23, 59)))).toEqual([2026, 9, 21, 0, 0]);
      expect(parts(startOfLocalDay(local(2026, 9, 21, 0, 0)))).toEqual([2026, 9, 21, 0, 0]);
    });
  });

  test("U-21 R-SESS-3: localDaysRange runs from local midnight of 'from' to the local midnight after 'to', also across a DST change", async () => {
    await withTimeZone(zone, () => {
      for (const [from, to] of [
        [local(2026, 2, 28, 15), local(2026, 2, 29, 15)],
        [local(2026, 9, 24, 15), local(2026, 9, 26, 15)],
        [local(2026, 11, 31, 15), local(2027, 0, 1, 15)],
      ]) {
        const range = localDaysRange(from, to);
        const start = new Date(range.start);
        const end = new Date(range.end);
        expect(parts(start)).toEqual([from.getFullYear(), from.getMonth(), from.getDate(), 0, 0]);
        const next = new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1);
        expect(parts(end)).toEqual(parts(next));
      }
    });
  });
});

describe("lookaheadEnd landing mid-day", () => {
  test("U-21 R-SESS-3: 15 Jun 12:00 in UTC lands on the expected instants", async () => {
    await withTimeZone("UTC", () => {
      const date = new Date("2026-06-15T12:00:00.000Z");
      expect(lookaheadEnd(date, 6).toISOString()).toBe("2026-09-15T00:00:00.000Z");
      expect(lookaheadEnd(date, 2).toISOString()).toBe("2026-07-16T00:00:00.000Z");
      expect(lookaheadEnd(date, 1).toISOString()).toBe("2026-06-30T12:00:00.000Z");
    });
  });
});

describe("picked local dates and times", () => {
  test("U-28 R-DB-TIME: formatDateTime shows the local date and time of a stored instant", async () => {
    await withTimeZone("Europe/Rome", () => {
      expect(formatDateTime("2026-10-28T23:30:00.000Z")).toBe("29 October 2026 at 00:30");
    });
    expect(formatDateTime("2026-10-28T23:30:00.000Z")).toBe("28 October 2026 at 23:30");
  });

  test("U-29 R-DB-TIME: atLocalDateTime joins the local day of one date and the local time of another, to the minute", async () => {
    await withTimeZone("Asia/Kolkata", () => {
      const day = new Date("2026-10-20T20:00:00.000Z"); // 21 Oct, 01:30 in Kolkata.
      const time = new Date("2026-03-03T12:45:17.123Z"); // 18:15 in Kolkata.
      expect(atLocalDateTime(day, time).toISOString()).toBe("2026-10-21T12:45:00.000Z");
    });
  });
});

describe("session start and duration", () => {
  test("U-31 R-DB-TIME R-SESS-7: formatStartTime shows the local time of day of a stored instant", async () => {
    await withTimeZone("Europe/Rome", () => {
      expect(formatStartTime("2026-10-29T13:32:10.000Z")).toBe("14:32");
    });
    expect(formatStartTime("2026-10-29T13:32:10.000Z")).toBe("13:32");
  });

  test.each([
    ["2026-10-29T13:32:00.000Z", "2026-10-29T14:17:00.000Z", 2700],
    ["2026-10-29T13:32:00.000Z", "2026-10-29T13:32:20.500Z", 20.5],
    ["2026-10-29T13:32:00.000Z", "2026-10-29T13:32:00.000Z", 0],
    ["2026-10-29T13:32:00.000Z", "2026-10-29T13:31:00.000Z", 0],
  ])("U-31 R-SESS-7: durationSeconds(%s, %s) is %d", (start, end, seconds) => {
    expect(durationSeconds(start, end)).toBe(seconds);
  });

  test("U-31 R-SESS-7: durationSeconds is undefined without an end or for an unparsable instant", () => {
    expect(durationSeconds("2026-10-29T13:32:00.000Z", null)).toBeUndefined();
    expect(durationSeconds("garbage", "2026-10-29T13:32:00.000Z")).toBeUndefined();
  });

  test.each([
    [0, "1 min"],
    [29, "1 min"],
    [90, "2 min"],
    [2700, "45 min"],
    [-30, "1 min"],
  ])("U-31 R-SESS-7 R-DAY-2: formatDuration(%d) is %s, without the estimate's ≈", (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text);
  });

  test("U-31 R-SESS-7: a sub-minute session reads as at least 1 minute, and the seconds are not rounded before the minutes", () => {
    expect(formatDuration(durationSeconds("2026-10-29T13:32:00.000Z", "2026-10-29T13:32:20.000Z")!)).toBe("1 min");
    // 89.6 s: rounding the seconds first would give 90 s → "2 min"; the day card shows "1 min".
    expect(formatDuration(durationSeconds("2026-10-29T13:32:00.000Z", "2026-10-29T13:33:29.600Z")!)).toBe("1 min");
  });
});
