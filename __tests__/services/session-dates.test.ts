import { applyReplayChanges, getDaySessions, getSessionDays, getSessionReplay, setSessionDates } from "@/services/tracking";
import { createPlan } from "@/services/workout";

import { expectRejectedUnchanged, failOn, recordWrites, sql } from "../../test/db";
import { ex, planInput, sessionFeedback, sessionSets, trackSession } from "../../test/factories";
import { at, withTimeZone } from "../../test/time";

const START = "2026-10-21T10:00:00.000Z";
const END = "2026-10-21T11:00:00.000Z";
const NOW = "2026-10-30T12:00:00.000Z";

const newPlan = () => createPlan(planInput({ title: "P", exercises: [ex("A", { sets: 1 })] }));

async function completed(): Promise<number> {
  const session = await trackSession(await newPlan(), { at: START, end: END });
  at(NOW);
  return session;
}

const stored = (session: number) =>
  sql<{ started_at: string; ended_at: string | null }>("SELECT started_at, ended_at FROM Session WHERE id = ?", [session])[0];

describe("setSessionDates", () => {
  test("SS-14 R-SES-RECORD: a start and a later end in the past are written and read back", async () => {
    const session = await completed();
    await setSessionDates(session, { startedAt: "2026-10-20T18:00:00.000Z", endedAt: "2026-10-20T19:15:00.000Z" });
    expect(await getSessionReplay(session)).toMatchObject({
      startedAt: "2026-10-20T18:00:00.000Z",
      endedAt: "2026-10-20T19:15:00.000Z",
    });
  });

  test("SS-14 R-SES-RECORD: a date left out stays exactly as stored", async () => {
    const session = await trackSession(await newPlan(), { at: "2026-10-21T10:00:12.345Z", end: "2026-10-21T11:02:33.456Z" });
    at(NOW);
    const log = recordWrites();
    await setSessionDates(session, { startedAt: "2026-10-21T09:00:00.000Z" });
    expect(log.writes()).toEqual([expect.objectContaining({ table: "Session", operation: "UPDATE", changed: ["started_at"] })]);
    expect(stored(session)).toEqual({ started_at: "2026-10-21T09:00:00.000Z", ended_at: "2026-10-21T11:02:33.456Z" });
  });

  test("SS-14 R-SES-RECORD: an end equal to the start and an end at the current time are accepted", async () => {
    const session = await completed();
    await setSessionDates(session, { endedAt: START });
    expect(stored(session).ended_at).toBe(START);
    await setSessionDates(session, { endedAt: NOW });
    expect(stored(session).ended_at).toBe(NOW);
  });

  test("SS-15 R-SES-RECORD R-SES-DAY: a new start moves the session to its local day, and only there", async () => {
    await withTimeZone("Europe/Rome", async () => {
      const session = await completed();
      // 23:30 on the 19th UTC is 01:30 on the 20th in Rome (CEST).
      await setSessionDates(session, { startedAt: "2026-10-19T23:30:00.000Z", endedAt: "2026-10-20T00:30:00.000Z" });
      expect((await getDaySessions("2026-10-20")).map((entry) => entry.id)).toEqual([session]);
      expect(await getDaySessions("2026-10-19")).toEqual([]);
      expect(await getDaySessions("2026-10-21")).toEqual([]);
      expect(await getSessionDays(2026, 10)).toEqual(["2026-10-20"]);
    });
  });

  test("SS-16 R-SES-RECORD: an end before the start given is rejected", async () => {
    const session = await completed();
    await expectRejectedUnchanged(
      () => setSessionDates(session, { startedAt: "2026-10-20T19:00:00.000Z", endedAt: "2026-10-20T18:00:00.000Z" }),
      "A session cannot end before it started",
    );
  });

  test("SS-16 R-SES-RECORD: one date is checked against the other as stored", async () => {
    const session = await completed();
    await expectRejectedUnchanged(() => setSessionDates(session, { startedAt: "2026-10-21T11:00:00.001Z" }), "A session cannot end before it started");
    await expectRejectedUnchanged(() => setSessionDates(session, { endedAt: "2026-10-21T09:59:59.999Z" }), "A session cannot end before it started");
  });

  test("SS-17 R-SES-RECORD: an end after the current time is rejected", async () => {
    const session = await completed();
    await expectRejectedUnchanged(() => setSessionDates(session, { endedAt: "2026-10-30T12:00:00.001Z" }), "A session cannot end in the future");
    expect(stored(session)).toEqual({ started_at: START, ended_at: END });
  });

  test("SS-18 R-SES-RECORD: the session in progress is rejected and stays in progress", async () => {
    const session = await trackSession(await newPlan(), { at: START, end: null });
    at(NOW);
    await expectRejectedUnchanged(
      () => setSessionDates(session, { startedAt: "2026-10-20T10:00:00.000Z", endedAt: "2026-10-20T11:00:00.000Z" }),
      /still in progress/,
    );
    expect(stored(session).ended_at).toBeNull();
  });

  test("SS-19 R-SES-RECORD: an unknown session is rejected", async () => {
    await expectRejectedUnchanged(() => setSessionDates(999, { endedAt: END }), "Session 999 does not exist");
  });

  test.each([
    ["not a date", "yesterday"],
    ["blank", ""],
    ["a day alone", "2026-10-20"],
    ["a day that does not exist", "2026-02-31T10:00:00.000Z"],
    ["no milliseconds", "2026-10-20T10:00:00Z"],
    ["a local offset", "2026-10-20T10:00:00.000+01:00"],
  ])("SS-20 R-DB-TIME R-SES-RECORD: %s is rejected, as start and as end", async (_case, value) => {
    const session = await completed();
    await expectRejectedUnchanged(() => setSessionDates(session, { startedAt: value }), `Expected a UTC ISO-8601 instant, got "${value}"`);
    await expectRejectedUnchanged(() => setSessionDates(session, { endedAt: value }), `Expected a UTC ISO-8601 instant, got "${value}"`);
  });
});

describe("applyReplayChanges with dates", () => {
  const edit = {
    sets: [{ exercise: 0, setIdx: 1, reps: 3 }],
    feedback: [{ exercise: 0, text: "moved" }],
  };

  test("SS-21 R-SES-RECORD: dates are applied together with the set and feedback changes", async () => {
    const session = await completed();
    await applyReplayChanges(session, { ...edit, startedAt: "2026-10-20T18:00:00.000Z", endedAt: "2026-10-20T19:00:00.000Z" });
    expect(stored(session)).toEqual({ started_at: "2026-10-20T18:00:00.000Z", ended_at: "2026-10-20T19:00:00.000Z" });
    expect(sessionSets(session)[0][2]).toBe(3);
    expect(sessionFeedback(session)).toEqual(["moved"]);
  });

  test("SS-21 R-SES-RECORD: without dates, the session row is not written", async () => {
    const session = await completed();
    const log = recordWrites();
    await applyReplayChanges(session, edit);
    expect(log.writes().map((write) => write.table)).toEqual(["SessionSet", "SessionExercise"]);
  });

  test.each([
    ["an end before the start", { endedAt: "2026-10-21T09:00:00.000Z" }],
    ["a future end", { endedAt: "2026-10-31T00:00:00.000Z" }],
    ["a malformed start", { startedAt: "yesterday" }],
  ])("SS-22 R-SES-RECORD: %s leaves the sets and feedback unwritten too", async (_case, dates) => {
    const session = await completed();
    await expectRejectedUnchanged(() => applyReplayChanges(session, { ...edit, ...dates }));
  });

  test("SS-22 R-SES-RECORD: a failed date write leaves the sets and feedback unwritten too", async () => {
    const session = await completed();
    const restore = failOn("Session", "UPDATE");
    await expectRejectedUnchanged(() => applyReplayChanges(session, { ...edit, startedAt: "2026-10-21T09:00:00.000Z" }), "injected");
    restore();
  });
});
