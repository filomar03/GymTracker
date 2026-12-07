import { chainColorSlots } from "@/services/chain";
import { getCalendarDays, getDaySessions, getSessionDays } from "@/services/tracking";
import { createPlan, getEstimatedDuration, modifyPlan } from "@/services/workout";

import { sql } from "../../test/db";
import { ex, planInput, trackSession } from "../../test/factories";
import { allowInconsistentDb } from "../../test/invariants";
import { withTimeZone, ZONES } from "../../test/time";

const newPlan = () => createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
const inRome = <T,>(fn: () => T | Promise<T>) => withTimeZone("Europe/Rome", fn);
const inLosAngeles = <T,>(fn: () => T | Promise<T>) => withTimeZone("America/Los_Angeles", fn);
const daySessionIds = async (date: string) => (await getDaySessions(date)).map((session) => session.id);

describe.each(ZONES)("stored instants in %s", (zone) => {
  test("ST-01 R-DB-TIME: stored timestamps are UTC ISO strings ending in Z, fixed width", async () => {
    await withTimeZone(zone, async () => {
      const plan = await newPlan();
      await trackSession(plan, { at: "2026-10-21T10:00:00.123Z", end: "2026-10-21T10:30:00.456Z" });
      const [row] = sql<{ started_at: string; ended_at: string }>("SELECT started_at, ended_at FROM Session");
      expect(row).toEqual({ started_at: "2026-10-21T10:00:00.123Z", ended_at: "2026-10-21T10:30:00.456Z" });
      expect(row.started_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    });
  });
});

describe("the local day of an instant", () => {
  test("ST-02 R-SES-DAY: in Rome, 00:30 local on 29 Oct (28 Oct 23:30Z) belongs to 2026-10-29", async () => {
    await inRome(async () => {
      const session = await trackSession(await newPlan(), { at: "2026-10-28T23:30:00.000Z" });
      expect(await daySessionIds("2026-10-29")).toEqual([session]);
      expect(await daySessionIds("2026-10-28")).toEqual([]);
      expect(await getSessionDays(2026, 10)).toEqual(["2026-10-29"]);
    });
  });

  test("ST-03 R-SES-DAY R-SES-PROGRESS-READS: in Los Angeles, 2026-11-01T05:00Z belongs to 31 Oct and to October", async () => {
    await inLosAngeles(async () => {
      const session = await trackSession(await newPlan(), { at: "2026-11-01T05:00:00.000Z" });
      expect(await daySessionIds("2026-10-31")).toEqual([session]);
      expect(await getSessionDays(2026, 10)).toEqual(["2026-10-31"]);
      expect(await getSessionDays(2026, 11)).toEqual([]);
    });
  });

  test("ST-04 R-SES-PROGRESS-READS: in Rome, 2026-10-31T23:30Z is in November", async () => {
    await inRome(async () => {
      await trackSession(await newPlan(), { at: "2026-10-31T23:30:00.000Z" });
      expect(await getSessionDays(2026, 11)).toEqual(["2026-11-01"]);
      expect(await getSessionDays(2026, 10)).toEqual([]);
    });
  });

  test("ST-05 R-SES-DAY: in Rome on 29 Mar 2026, a 23 h day, sessions around the skipped hour all belong to it", async () => {
    await inRome(async () => {
      const plan = await newPlan();
      const ids = [];
      // 00:30, 01:59, then 03:00 and 23:59 in summer time.
      for (const start of ["2026-03-28T23:30:00.000Z", "2026-03-29T00:59:00.000Z", "2026-03-29T01:00:00.000Z", "2026-03-29T21:59:00.000Z"]) {
        ids.push(await trackSession(plan, { at: start, end: new Date(Date.parse(start) + 60_000).toISOString() }));
      }
      expect(await daySessionIds("2026-03-29")).toEqual(ids);
      expect(await daySessionIds("2026-03-28")).toEqual([]);
      expect(await daySessionIds("2026-03-30")).toEqual([]);
    });
  });

  test("ST-06 R-SES-DAY: in Rome on 25 Oct 2026, a 25 h day, sessions at both 02:30s belong to it", async () => {
    await inRome(async () => {
      const plan = await newPlan();
      const first = await trackSession(plan, { at: "2026-10-25T00:30:00.000Z", end: "2026-10-25T00:40:00.000Z" });
      const second = await trackSession(plan, { at: "2026-10-25T01:30:00.000Z", end: "2026-10-25T01:40:00.000Z" });
      expect(new Date("2026-10-25T00:30:00.000Z").getHours()).toBe(2);
      expect(new Date("2026-10-25T01:30:00.000Z").getHours()).toBe(2);
      expect(await daySessionIds("2026-10-25")).toEqual([first, second]);
      expect(await daySessionIds("2026-10-24")).toEqual([]);
      expect(await daySessionIds("2026-10-26")).toEqual([]);
    });
  });

  test("ST-07 R-SES-DAY: in Kolkata, 18:29Z on 28 Oct is 28 Oct, and 18:30Z is 29 Oct", async () => {
    await withTimeZone("Asia/Kolkata", async () => {
      const plan = await newPlan();
      const before = await trackSession(plan, { at: "2026-10-28T18:29:00.000Z", end: "2026-10-28T18:29:30.000Z" });
      const after = await trackSession(plan, { at: "2026-10-28T18:30:00.000Z", end: "2026-10-28T18:31:00.000Z" });
      expect(await daySessionIds("2026-10-28")).toEqual([before]);
      expect(await daySessionIds("2026-10-29")).toEqual([after]);
    });
  });

  test("ST-08 R-SES-DAY: in Kiritimati, 10:00Z on 28 Oct belongs to 29 Oct", async () => {
    await withTimeZone("Pacific/Kiritimati", async () => {
      const session = await trackSession(await newPlan(), { at: "2026-10-28T10:00:00.000Z" });
      expect(await daySessionIds("2026-10-29")).toEqual([session]);
      expect(await daySessionIds("2026-10-28")).toEqual([]);
    });
  });

  test("ST-09 R-DB-TIME R-SES-DAY: changing the device time zone regroups the same instants by the new zone", async () => {
    const session = await trackSession(await newPlan(), { at: "2026-10-28T23:30:00.000Z" });
    await withTimeZone("UTC", async () => {
      expect(await daySessionIds("2026-10-28")).toEqual([session]);
      expect(await getSessionDays(2026, 10)).toEqual(["2026-10-28"]);
    });
    await inRome(async () => {
      expect(await daySessionIds("2026-10-29")).toEqual([session]);
      expect(await daySessionIds("2026-10-28")).toEqual([]);
    });
    await withTimeZone("America/Los_Angeles", async () => {
      expect(await daySessionIds("2026-10-28")).toEqual([session]);
    });
    await withTimeZone("Pacific/Kiritimati", async () => {
      expect(await getSessionDays(2026, 10)).toEqual(["2026-10-29"]);
    });
  });

  test("ST-10 R-DB-TIME: in Rome, a session from 01:30 to 03:30 local on the spring-forward day lasts 1 hour", async () => {
    await inRome(async () => {
      await trackSession(await newPlan(), { at: "2026-03-29T00:30:00.000Z", end: "2026-03-29T01:30:00.000Z" });
      const [session] = await getDaySessions("2026-03-29");
      expect(new Date(session.startedAt).getHours()).toBe(1);
      expect(session.durationSeconds).toBe(3600);
    });
  });
});

describe.each(ZONES)("day and month reads in %s", (zone) => {
  const local = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).toISOString();

  test.each(["2026-02-30", "2026-13-01"])("ST-11 R-SES-PROGRESS-READS: the day %s does not exist and has no sessions", async (date) => {
    await withTimeZone(zone, async () => expect(await getDaySessions(date)).toEqual([]));
  });

  test.each(["", "2026-1-5", "2026-10-28T00"])("ST-11 R-SES-PROGRESS-READS: the malformed date %j throws", async (date) => {
    await withTimeZone(zone, async () => {
      expect(() => getDaySessions(date)).toThrow(`Expected a date as YYYY-MM-DD, got "${date}"`);
    });
  });

  test.each([-1, 10000, 1.5, NaN])("ST-12 R-SES-PROGRESS-READS: year %p throws", async (year) => {
    await withTimeZone(zone, async () => {
      expect(() => getSessionDays(year, 1)).toThrow(`Invalid year: ${year}`);
    });
  });

  test.each([0, 13, 1.5])("ST-12 R-SES-PROGRESS-READS: month %p throws", async (month) => {
    await withTimeZone(zone, async () => {
      expect(() => getSessionDays(2026, month)).toThrow(`Invalid month: ${month} (expected 1-12)`);
    });
  });

  test.each([0, 50, 99])("ST-12 R-SES-PROGRESS-READS: year %d is valid", async (year) => {
    await withTimeZone(zone, async () => expect(await getSessionDays(year, 6)).toEqual([]));
  });

  test("ST-14 R-PLAN-ESTIMATE: a stored session that ended before it started has no duration and is ignored by the estimate, but shows on its day", async () => {
    allowInconsistentDb("ended-before-started");
    await withTimeZone(zone, async () => {
      const plan = await newPlan();
      const start = local(2026, 10, 21);
      const session = await trackSession(plan, { at: start });
      // Stored before KB-12 was fixed: completing no longer writes such an end.
      sql("UPDATE Session SET ended_at = ? WHERE id = ?", [new Date(Date.parse(start) - 60_000).toISOString(), session]);
      expect(await getEstimatedDuration(plan)).toBeNull();
      expect(await getDaySessions("2026-10-21")).toEqual([
        { id: session, workoutTitle: "P", startedAt: start, durationSeconds: undefined },
      ]);
    });
  });

  test("ST-15 R-SES-PROGRESS-READS: a session whose start is in the future shows on that future day", async () => {
    await withTimeZone(zone, async () => {
      await trackSession(await newPlan(), { at: local(2031, 5, 10) });
      expect(await getSessionDays(2031, 5)).toEqual(["2031-05-10"]);
    });
  });

  test("ST-16 R-PROG-2b R-SES-PROGRESS-READS: in-progress sessions are excluded from month days and day lists", async () => {
    await withTimeZone(zone, async () => {
      const plan = await newPlan();
      await trackSession(plan, { at: local(2026, 10, 21), end: null });
      expect(await getSessionDays(2026, 10)).toEqual([]);
      expect(await getDaySessions("2026-10-21")).toEqual([]);
    });
  });

  test("ST-17 R-SES-DAY: sessions on 29 Feb 2028 are found", async () => {
    await withTimeZone(zone, async () => {
      const session = await trackSession(await newPlan(), { at: local(2028, 2, 29) });
      expect(await daySessionIds("2028-02-29")).toEqual([session]);
      expect(await getSessionDays(2028, 2)).toEqual(["2028-02-29"]);
    });
  });

  test("ST-18 R-SES-DAY: a session from 23:50 to 00:20 the next day belongs only to its start day", async () => {
    await withTimeZone(zone, async () => {
      const session = await trackSession(await newPlan(), { at: local(2026, 10, 21, 23, 50), end: local(2026, 10, 22, 0, 20) });
      expect(await daySessionIds("2026-10-21")).toEqual([session]);
      expect(await daySessionIds("2026-10-22")).toEqual([]);
      expect(await getSessionDays(2026, 10)).toEqual(["2026-10-21"]);
    });
  });
});

describe("calendar days", () => {
  test("ST-19 R-PROG-2 R-PLAN-COLOR: local days ascending with their session count, and the chain slot only for a single-session day", async () => {
    await inRome(async () => {
      const a = await createPlan(planInput({ title: "A", exercises: [ex("A", { sets: 1 })] }));
      const b = await createPlan(planInput({ title: "B", exercises: [ex("B", { sets: 1 })] }));
      // 3 March: one session of B. 4 March: two of A. 5 March: A and B.
      await trackSession(b, { at: "2026-03-03T10:00:00.000Z" });
      await trackSession(a, { at: "2026-03-04T08:00:00.000Z" });
      await trackSession(a, { at: "2026-03-04T18:00:00.000Z" });
      await trackSession(a, { at: "2026-03-05T08:00:00.000Z" });
      await trackSession(b, { at: "2026-03-05T18:00:00.000Z" });
      expect(chainColorSlots().get(b)).toBe(1);
      expect(await getCalendarDays(2026, 3)).toEqual([
        { date: "2026-03-03", sessions: 1, colorSlot: 1 },
        { date: "2026-03-04", sessions: 2 },
        { date: "2026-03-05", sessions: 2 },
      ]);
      // The same days as the plain read.
      expect((await getCalendarDays(2026, 3)).map((day) => day.date)).toEqual(await getSessionDays(2026, 3));
    });
  });

  test("ST-19 R-PROG-2: a session in progress does not count, and a clone's day has its chain's slot", async () => {
    await inRome(async () => {
      const first = await createPlan(planInput({ title: "First", exercises: [ex("A", { sets: 1 })] }));
      const v1 = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
      await trackSession(v1, { at: "2026-03-02T10:00:00.000Z" });
      const v2 = await modifyPlan(v1, planInput({ title: "P", exercises: [ex("B", { sets: 1 })] }));
      await trackSession(v2, { at: "2026-03-06T10:00:00.000Z" });
      // First's session on 6 March is still in progress: only P's counts there.
      await trackSession(first, { at: "2026-03-06T08:00:00.000Z", end: null });
      expect(await getCalendarDays(2026, 3)).toEqual([
        { date: "2026-03-02", sessions: 1, colorSlot: 1 },
        { date: "2026-03-06", sessions: 1, colorSlot: 1 },
      ]);
    });
  });

  test("ST-19 R-SES-DAY R-SES-PROGRESS-READS: days are grouped at local midnight, in Rome and in Los Angeles", async () => {
    const plan = await createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));
    await trackSession(plan, { at: "2026-10-31T23:30:00.000Z", end: "2026-10-31T23:45:00.000Z" });
    await trackSession(plan, { at: "2026-11-01T05:00:00.000Z", end: "2026-11-01T05:30:00.000Z" });
    await inRome(async () => {
      expect(await getCalendarDays(2026, 11)).toEqual([{ date: "2026-11-01", sessions: 2 }]);
      expect(await getCalendarDays(2026, 10)).toEqual([]);
    });
    await inLosAngeles(async () => {
      expect(await getCalendarDays(2026, 10)).toEqual([{ date: "2026-10-31", sessions: 2 }]);
      expect(await getCalendarDays(2026, 11)).toEqual([]);
    });
  });

  test.each([-1, 10000, 2026.5, NaN])("ST-19 R-SES-PROGRESS-READS: year %d is rejected", (year) => {
    expect(() => getCalendarDays(year, 1)).toThrow(`Invalid year: ${year}`);
  });

  test.each([0, 13, 1.5, NaN])("ST-19 R-SES-PROGRESS-READS: month %d is rejected", (month) => {
    expect(() => getCalendarDays(2026, month)).toThrow(`Invalid month: ${month} (expected 1-12)`);
  });
});

describe("the last month of year 9999", () => {
  async function decemberSession() {
    await trackSession(await newPlan(), { at: "9999-12-15T12:00:00.000Z" });
    return getSessionDays(9999, 12);
  }

  test("ST-13 R-SES-PROGRESS-READS: December 9999 lists its sessions in UTC", async () => {
    await withTimeZone("UTC", async () => expect(await decemberSession()).toEqual(["9999-12-15"]));
  });

  test("ST-13 R-SES-PROGRESS-READS: December 9999 lists its sessions in Los Angeles", async () => {
    await inLosAngeles(async () => expect(await decemberSession()).toEqual(["9999-12-15"]));
  });

  test("ST-13 R-SES-PROGRESS-READS: east of UTC the month's end stays in year 9999, so December lists its sessions", async () => {
    await inRome(async () => expect(await decemberSession()).toEqual(["9999-12-15"]));
  });
});
