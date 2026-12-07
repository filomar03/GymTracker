import { act, fireEvent, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import { Vibration } from "react-native";

import { SETTLE_TIMEOUT_MS } from "@/hooks/use-tracking-session";
import * as trackingService from "@/services/tracking";
import { deleteSession, startSession } from "@/services/tracking";
import { createPlan } from "@/services/workout";

import { failOn, recordWrites, sql } from "../../test/db";
import { ex, planInput, sessionFeedback, sessionSets, trackSession } from "../../test/factories";
import { setAppState } from "../../test/mocks/app-state";
import { pulses } from "../../test/mocks/haptics";
import { isVolumeArmed, pressVolumeDown } from "../../test/mocks/volume-key";
import {
  advance,
  doubleTap,
  expectNoDialog,
  findHosts,
  expectDialog,
  goBack,
  hold,
  startHold,
  pressButton,
  pressDialogButton,
  renderApp,
  settle,
  typeWeight,
} from "../../test/render";
import { advanceClock, at } from "../../test/time";

const NOW = "2026-10-30T12:00:00.000Z";

const start = (index = 0) => screen.getAllByLabelText("Start rest timer")[index];
const skip = (index = 0) => screen.getAllByLabelText("Skip rest timer")[index];
const nextSet = (index = 0) => fireEvent.press(screen.getAllByLabelText("Next set")[index]);
const previousSet = (index = 0) => fireEvent.press(screen.getAllByLabelText("Previous set")[index]);
const setWrites = (log: ReturnType<typeof recordWrites>) => log.writes().filter((write) => write.table === "SessionSet");

/** Bench 2 sets at 60 s, then Row 1 set at 30 s, on its tracking screen. */
async function tracking() {
  at(NOW);
  const plan = await createPlan(
    planInput({ title: "Push", exercises: [ex("Bench", { sets: 2, restSecs: 60 }), ex("Row", { sets: 1, restSecs: 30 })] }),
  );
  const session = await startSession(plan);
  await renderApp(`/workouts/tracking/${plan}`);
  return { plan, session };
}

/** The same plan, reached from home: leaving and returning have somewhere to go. */
async function trackingFromHome() {
  at(NOW);
  const plan = await createPlan(
    planInput({ title: "Push", exercises: [ex("Bench", { sets: 1, restSecs: 60 }), ex("Row", { sets: 1, restSecs: 30 })] }),
  );
  await renderApp("/");
  await fireEvent.press(screen.getByText("Push"));
  await settle();
  return { plan, session: sql<{ id: number }>("SELECT id FROM Session")[0].id };
}

const enabledStarts = () => screen.queryAllByLabelText("Start rest timer").filter((button) => !button.props.accessibilityState?.disabled).length;

/** Runs a timer to zero, on a live tick. */
async function ring(index = 0) {
  await fireEvent.press(start(index));
  await advance(60_000 + 250);
}

describe("gating", () => {
  test("UI-TT01 R-TRK-8: each exercise's first timer can be started or skipped, later sets wait for their own exercise", async () => {
    await tracking();
    expect(start(0)).toBeEnabled();
    expect(skip(0)).toBeEnabled();
    // Row's set 1, shown in its own block, does not wait for Bench.
    expect(start(1)).toBeEnabled();
    expect(skip(1)).toBeEnabled();
    await nextSet(0);
    expect(start(0)).toBeDisabled();
    expect(skip(0)).toBeDisabled();
  });

  test("UI-TT01 R-TRK-8: timers follow set order within each exercise, and exercises in any order", async () => {
    await tracking();
    // Row first, while Bench is untouched.
    await fireEvent.press(skip(1));
    expect(screen.getAllByLabelText("Skipped")).toHaveLength(1);
    expect(start(0)).toBeEnabled();
    await fireEvent.press(skip(0));
    // Bench moved on to set 2, whose timer is the only one left.
    expect(screen.getByText("Set 2 / 2")).toBeOnTheScreen();
    expect(start(0)).toBeEnabled();
    await fireEvent.press(skip(0));
    expect(screen.queryByLabelText("Start rest timer")).not.toBeOnTheScreen();
    expect(screen.getAllByLabelText("Skipped")).toHaveLength(2);
    await previousSet(0);
    expect(screen.getAllByLabelText("Skipped")).toHaveLength(2);
  });

  test("UI-TT16 R-TRK-8 R-TRK-12 R-SES-RECORD: interleaved exercises resume on their own first open set, and Complete stores the rest with 0 reps", async () => {
    at(NOW);
    const plan = await createPlan(
      planInput({ title: "Push", exercises: [ex("Bench", { sets: 2, restSecs: 60 }), ex("Row", { sets: 2, restSecs: 30 })] }),
    );
    await renderApp("/");
    await fireEvent.press(screen.getByText("Push"));
    await settle();
    const session = sql<{ id: number }>("SELECT id FROM Session")[0].id;
    await fireEvent.press(skip(0)); // Bench set 1
    await fireEvent.press(skip(1)); // Row set 1
    await fireEvent.press(skip(0)); // Bench set 2
    expect(sessionSets(session).map(([position, setIdx]) => [position, setIdx])).toEqual([
      [1, 1],
      [1, 2],
      [2, 1],
    ]);

    await goBack();
    await pressButton(/^Resume Push/);
    expect(screen).toHavePathname(`/workouts/tracking/${plan}`);
    // Bench is fully recorded and shows its last set; Row opens on its set 2.
    expect(screen.getAllByText("Set 2 / 2")).toHaveLength(2);
    expect(screen.getAllByLabelText("Start rest timer")).toHaveLength(1);
    expect(start(0)).toBeEnabled();

    await pressButton("Complete workout");
    await expectDialog("Complete workout?", /1 set hasn't been recorded/);
    await pressDialogButton("Complete");
    await settle();
    expect(sessionSets(session).at(-1)).toEqual([2, 2, 0, 0]);
    expect(sql<{ ended_at: string | null }>("SELECT ended_at FROM Session")[0].ended_at).not.toBeNull();
  });

  test("UI-TT01 R-TRK-8: one timer runs at a time", async () => {
    await tracking();
    await fireEvent.press(start(0));
    expect(screen.getByLabelText("Resting")).toBeOnTheScreen();
    expect(enabledStarts()).toBe(0);
    expect(screen.getAllByLabelText("Skip rest timer").every((button) => button.props.accessibilityState?.disabled)).toBe(true);
  });
});

describe("running and ringing", () => {
  test("UI-TT17 R-TRK-8 R-TRK-9 R-TRK-10: holding the running badge resets the timer as soon as the hold is recognised, the finger still down: nothing written, the set still editable, another exercise can start, and it pulses once", async () => {
    const { session } = await tracking();
    await typeWeight(1, "50");
    await fireEvent.press(screen.getAllByLabelText("More reps for set 1")[0]);
    const reps = screen.getAllByText(/^\d+ reps$/)[0].children.join("");
    await fireEvent.press(start(0));
    const log = recordWrites();
    await advance(10_000);

    // A tap does nothing; a hold resets.
    await fireEvent.press(screen.getByRole("button", { name: "Resting" }));
    expect(screen.getByLabelText("Resting")).toBeOnTheScreen();
    expect(pulses()).toBe(0);
    const { lift } = await startHold(screen.getByRole("button", { name: "Resting" }));
    expect(pulses()).toBe(1);
    expect(screen.queryByLabelText("Resting")).not.toBeOnTheScreen();
    await lift();
    expect(pulses()).toBe(1);
    expect(start(0)).toBeEnabled();
    expect(skip(0)).toBeEnabled();
    expect(screen.getByText("1:00")).toBeOnTheScreen();
    expect(screen.getByText("Set 1 / 2")).toBeOnTheScreen();
    expect(screen.getAllByText(/^\d+ reps$/)[0]).toHaveTextContent(reps);
    expect(screen.getAllByLabelText("Type weight for set 1")[0]).toHaveTextContent("50");
    expect(screen.getAllByLabelText("More reps for set 1")[0]).toBeEnabled();

    // Its old end passes silently: it no longer runs.
    await advance(60_000);
    expect(screen.queryByLabelText("Stop alarm")).not.toBeOnTheScreen();
    expect(Vibration.vibrate).not.toHaveBeenCalled();
    expect(log.writes()).toEqual([]);
    expect(sessionSets(session)).toEqual([]);

    // No timer runs, so Row's can start.
    await fireEvent.press(start(1));
    expect(screen.getByLabelText("Resting")).toBeOnTheScreen();
  });

  test("UI-TT02 R-TRK-9: running shows the countdown", async () => {
    await tracking();
    await fireEvent.press(start(0));
    expect(screen.getByLabelText("Resting")).toBeOnTheScreen();
    await advance(1000);
    expect(screen.getByText("0:59")).toBeOnTheScreen();
    await advance(29_000);
    // Row's idle timer also reads 0:30.
    expect(screen.getAllByText("0:30")).toHaveLength(2);
    expect(Vibration.vibrate).not.toHaveBeenCalled();
  });

  test("UI-TT02 R-TRK-10 R-TRK-11: at zero the timer rings: it vibrates in a loop, arms volume-down and writes the set", async () => {
    const { session } = await tracking();
    await typeWeight(1, "50");
    const log = recordWrites();
    await ring();
    expect(screen.getByLabelText("Stop alarm")).toBeOnTheScreen();
    expect(Vibration.vibrate).toHaveBeenCalledTimes(1);
    expect(Vibration.vibrate).toHaveBeenCalledWith([0, 800, 400], true);
    expect(isVolumeArmed()).toBe(true);
    // One INSERT: set 1, with the reps and weight it showed.
    expect(setWrites(log)).toEqual([{ table: "SessionSet", operation: "INSERT", rowId: 1, changed: [] }]);
    expect(sessionSets(session)).toEqual([[1, 1, 8, 50]]);
    await fireEvent.press(screen.getByLabelText("Stop alarm"));
  });

  test("UI-TT02 R-TRK-10: an untouched seeded weight is written when the timer reaches zero", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 1, restSecs: 60 })] }));
    await trackSession(plan, { at: "2026-10-01T10:00:00.000Z", sets: [[80]] });
    at(NOW);
    const session = await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    await ring();
    expect(sessionSets(session)).toEqual([[1, 1, 8, 80]]);
    await fireEvent.press(screen.getByLabelText("Stop alarm"));
  });

  test("UI-TT03 R-TRK-10: Skip writes the set immediately", async () => {
    await tracking();
    const log = recordWrites();
    await fireEvent.press(skip(0));
    expect(log.writes()).toEqual([{ table: "SessionSet", operation: "INSERT", rowId: 1, changed: [] }]);
    await previousSet(0);
    expect(screen.getByLabelText("Skipped")).toBeOnTheScreen();
  });

  const ENDINGS: [string, () => Promise<void>][] = [
    ["Stop", () => fireEvent.press(screen.getByLabelText("Stop alarm"))],
    ["volume-down", () => act(async () => pressVolumeDown())],
    ["AppState background", () => act(async () => setAppState("background"))],
    ["AppState inactive", () => act(async () => setAppState("inactive"))],
  ];

  test.each(ENDINGS)("UI-TT04 R-TRK-11: ringing ends on %s: the timer is Done and the vibration stops", async (_name, end) => {
    await tracking();
    await ring();
    expect(Vibration.cancel).not.toHaveBeenCalled();
    await end();
    // The block moved on to set 2; set 1 is Done.
    expect(screen.getByText("Set 2 / 2")).toBeOnTheScreen();
    await previousSet(0);
    expect(screen.getByLabelText("Done")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Stop alarm")).not.toBeOnTheScreen();
    expect(Vibration.cancel).toHaveBeenCalled();
    expect(isVolumeArmed()).toBe(false);
  });

  test("UI-TT04 R-TRK-11: ringing ends when navigating away", async () => {
    await trackingFromHome();
    await ring();
    expect(screen.getByLabelText("Stop alarm")).toBeOnTheScreen();
    await goBack();
    expect(Vibration.cancel).toHaveBeenCalled();
    await pressButton(/^Resume Push/);
    expect(screen.getByLabelText("Done")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Stop alarm")).not.toBeOnTheScreen();
  });

  test("UI-TT05 R-TRK-11: after leaving the screen, volume-down is no longer armed", async () => {
    await trackingFromHome();
    await ring();
    expect(isVolumeArmed()).toBe(true);
    await goBack();
    expect(isVolumeArmed()).toBe(false);
  });

  test("UI-TT06 R-TRK-11: a timer that expires while the screen is away finishes as Done without ringing, and its set is recorded", async () => {
    await trackingFromHome();
    await typeWeight(1, "55");
    await fireEvent.press(start(0));
    await advance(1000);
    await goBack();
    const log = recordWrites();
    advanceClock(120_000);
    await pressButton(/^Resume Push/);
    expect(screen.getAllByLabelText("Done")).toHaveLength(1);
    expect(screen.queryByLabelText("Stop alarm")).not.toBeOnTheScreen();
    expect(Vibration.vibrate).not.toHaveBeenCalled();
    expect(log.writes().filter((write) => write.table === "SessionSet").map((write) => write.rowId)).toEqual([1]);
  });

  test("UI-T17 R-TRK-11: opening loads the session once, and a timer that ran out away is recorded once on return", async () => {
    const loads = jest.spyOn(trackingService, "getTrackingState");
    const records = jest.spyOn(trackingService, "recordSet");
    const { plan } = await trackingFromHome();
    expect(loads.mock.calls).toEqual([[plan]]);
    await fireEvent.press(start(0));
    await advance(1000);
    await goBack();
    advanceClock(120_000);
    await pressButton(/^Resume Push/);
    expect(loads.mock.calls).toEqual([[plan], [plan]]);
    expect(records).toHaveBeenCalledTimes(1);
    expect(screen.getAllByLabelText("Done")).toHaveLength(1);
  });

  test("UI-TT07 R-TRK-11: a timer that expires while the app is in the background finishes as Done without ringing on return", async () => {
    const { session } = await tracking();
    await fireEvent.press(start(0));
    await act(async () => setAppState("background"));
    await advance(120_000);
    await act(async () => setAppState("active"));
    await advance(500);
    const rang = (Vibration.vibrate as jest.Mock).mock.calls.length > 0;
    const stop = screen.queryByLabelText("Stop alarm");
    if (stop) await fireEvent.press(stop);
    expect(rang).toBe(false);
    expect(stop).toBeNull();
    // Recorded, and the card moved on as for a timer that ended while away (R-TRK-15).
    expect(sessionSets(session)).toEqual([[1, 1, 8, 0]]);
    expect(screen.getByText("Set 2 / 2")).toBeOnTheScreen();
    await previousSet(0);
    expect(screen.getByLabelText("Done")).toBeOnTheScreen();
  });

  test("UI-TT07 R-TRK-11: with no tick in the background (JS suspended), returning finishes the overdue timer as Done before any tick can ring it", async () => {
    const { session } = await tracking();
    await fireEvent.press(start(0));
    await act(async () => setAppState("background"));
    // The clock jumps past the end with no interval firing, as on a device that suspends JS.
    at(new Date(Date.parse(NOW) + 120_000).toISOString());
    await act(async () => setAppState("active"));
    expect(sessionSets(session)).toEqual([[1, 1, 8, 0]]);
    await advance(500);
    expect(Vibration.vibrate).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Stop alarm")).toBeNull();
    expect(screen.getByText("Set 2 / 2")).toBeOnTheScreen();
  });

  test("UI-TT09 SG-14 R-TRK-7: with rest 0, Rest moves to ringing on the next tick", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 1, restSecs: 0 })] }));
    await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    await fireEvent.press(start(0));
    expect(screen.getByLabelText("Resting")).toBeOnTheScreen();
    expect(screen.getByText("0:00")).toBeOnTheScreen();
    await advance(250);
    expect(screen.getByLabelText("Stop alarm")).toBeOnTheScreen();
    expect(Vibration.vibrate).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByLabelText("Stop alarm"));
  });
});

describe("timer state across visits", () => {
  test("UI-TT08 R-TRK-12: timer state survives leaving and returning", async () => {
    await trackingFromHome();
    await fireEvent.press(skip(0));
    await fireEvent.press(start(0));
    await advance(5000);
    await goBack();
    await pressButton(/^Resume Push/);
    expect(screen.getByLabelText("Skipped")).toBeOnTheScreen();
    expect(screen.getByLabelText("Resting")).toBeOnTheScreen();
    expect(screen.getByText(/^0:2[0-9]$/)).toBeOnTheScreen();
    await advance(30_000);
    await fireEvent.press(screen.getByLabelText("Stop alarm"));
  });

  test("UI-TT08 R-TRK-12: it resets after a discard plus a new session that reuses the session id", async () => {
    const { session } = await trackingFromHome();
    await fireEvent.press(skip(0));
    await goBack();
    await deleteSession(session);
    advanceClock(60_000);
    const next = await startSession(1);
    expect(next).toBe(session);
    await act(async () => router.push("/workouts/tracking/1"));
    await settle();
    expect(screen.queryByLabelText("Skipped")).not.toBeOnTheScreen();
    expect(screen.getAllByLabelText("Start rest timer")).toHaveLength(2);
  });
});

describe("Complete", () => {
  const complete = () => fireEvent.press(screen.getByLabelText("Complete workout"));

  test("UI-TT10 R-TRK-14: Complete with unrecorded sets asks 'Complete workout?', stating how many", async () => {
    await tracking();
    await complete();
    await expectDialog("Complete workout?", "3 sets haven't been recorded. They are saved with 0 reps.");
    await pressDialogButton("Cancel");
    await fireEvent.press(skip(0));
    await fireEvent.press(skip(0));
    await complete();
    await expectDialog("Complete workout?", "1 set hasn't been recorded. It is saved with 0 reps.");
    await pressDialogButton("Cancel");
  });

  test("UI-TT18 R-TRK-14 R-SES-COMPLETE: a set whose timer is still running counts as unrecorded and is stored with 0 reps at the weight it shows", async () => {
    const { session } = await tracking();
    await fireEvent.press(skip(0));
    await typeWeight(2, "60");
    await fireEvent.press(start(0));
    expect(screen.getByLabelText("Resting")).toBeOnTheScreen();
    await complete();
    await expectDialog("Complete workout?", "2 sets haven't been recorded. They are saved with 0 reps.");
    await pressDialogButton("Complete");
    await settle();
    expect(sessionSets(session).slice(1)).toEqual([
      [1, 2, 0, 60],
      [2, 1, 0, 0],
    ]);
    expect(sql<{ ended_at: string | null }>("SELECT ended_at FROM Session")[0].ended_at).not.toBeNull();
  });

  test("UI-TT10 R-TRK-14: with every set recorded, Complete ends the session without a prompt, also with weights left at 0", async () => {
    const { session } = await tracking();
    for (let k = 0; k < 3; k++) await fireEvent.press(skip(0));
    await complete();
    await settle();
    expect(sql<{ ended_at: string | null }>("SELECT ended_at FROM Session")[0].ended_at).not.toBeNull();
    expect(sessionSets(session)).toEqual([
      [1, 1, 8, 0],
      [1, 2, 8, 0],
      [2, 1, 8, 0],
    ]);
  });

  test("UI-TT10 R-TRK-14: Cancel changes nothing", async () => {
    const { plan, session } = await tracking();
    await complete();
    await expectDialog("Complete workout?");
    await pressDialogButton("Cancel");
    expect(sql("SELECT ended_at FROM Session")).toEqual([{ ended_at: null }]);
    expect(sessionSets(session)).toEqual([]);
    expect(screen).toHavePathname(`/workouts/tracking/${plan}`);
  });

  test("UI-TT11 R-TRK-13 R-TRK-14 R-SES-COMPLETE: confirming writes the focused feedback, the unrecorded sets with 0 reps, and sets ended_at", async () => {
    const { session } = await trackingFromHome();
    await fireEvent.changeText(screen.getAllByPlaceholderText("Feedback")[1], "still typing");
    await complete();
    await expectDialog("Complete workout?");
    await pressDialogButton("Complete");
    await settle();
    expect(sessionFeedback(session)).toEqual([null, "still typing"]);
    expect(sql<{ ended_at: string | null }>("SELECT ended_at FROM Session")[0].ended_at).not.toBeNull();
    expect(sessionSets(session)).toEqual([
      [1, 1, 0, 0],
      [2, 1, 0, 0],
    ]);
    expect(screen).toHavePathname("/workouts");
  });

  test("UI-TT11 R-TRK-14: Complete stops any ringing and leaves the screen", async () => {
    await trackingFromHome();
    await ring();
    expect(screen.getByLabelText("Stop alarm")).toBeOnTheScreen();
    await complete();
    await expectDialog("Complete workout?", "1 set hasn't been recorded. It is saved with 0 reps.");
    await pressDialogButton("Complete");
    await settle();
    expect(Vibration.cancel).toHaveBeenCalled();
    expect(isVolumeArmed()).toBe(false);
    expect(screen).toHavePathname("/workouts");
  });

  test("UI-TT11 R-TRK-14: completing a session resumed from the Progress tab returns to Progress", async () => {
    await trackingFromHome();
    await goBack();
    await fireEvent.press(screen.getByRole("button", { name: "Progress, tab, 2 of 2" }));
    await settle();
    await pressButton(/^Resume Push/);
    await complete();
    await expectDialog("Complete workout?");
    await pressDialogButton("Complete");
    await settle();
    expect(screen).toHavePathname("/progress");
  });

  test("UI-TT12 R-TRK-14: a double tap on 'Complete workout' leaves the screen exactly once", async () => {
    await trackingFromHome();
    await fireEvent.press(skip(0));
    await fireEvent.press(skip(0));
    await goBack();
    await fireEvent.press(screen.getByRole("button", { name: "Progress, tab, 2 of 2" }));
    await settle();
    await pressButton(/^Resume Push/);
    await doubleTap(screen.getByLabelText("Complete workout"));
    await settle();
    // Two pops would go past the tabs' current tab.
    expect(screen).toHavePathname("/progress");
  });

  test("UI-TT12 R-TRK-14: with sets unrecorded, a double tap on 'Complete workout' asks once; Cancel then lets it ask again", async () => {
    await trackingFromHome();
    await doubleTap(screen.getByLabelText("Complete workout"));
    await settle();
    expect(findHosts((props) => props.accessibilityRole === "alert")).toHaveLength(1);
    await expectDialog("Complete workout?");
    await pressDialogButton("Cancel");
    expectNoDialog();
    await fireEvent.press(screen.getByLabelText("Complete workout"));
    await expectDialog("Complete workout?");
    await pressDialogButton("Complete");
    await settle();
    expectNoDialog();
    expect(screen).toHavePathname("/workouts");
  });

  test("UI-TT13 R-TRK-11 R-TRK-14: a running timer that expires during the exit after Complete does not vibrate", async () => {
    await trackingFromHome();
    await fireEvent.press(start(0));
    await advance(59_900);
    await complete();
    await expectDialog("Complete workout?");
    await pressDialogButton("Complete");
    await advance(1000);
    await settle();
    expect(Vibration.vibrate).not.toHaveBeenCalled();
  });
});

describe("auto-advance", () => {
  /** Bench 3 sets at 60 s, on its tracking screen. */
  async function bench3() {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 3, restSecs: 60 })] }));
    const session = await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    return session;
  }

  test("UI-TT14 R-TRK-10: skipping the shown set records it, read-only, and moves to the next set", async () => {
    const session = await bench3();
    await fireEvent.press(skip(0));
    expect(sessionSets(session)).toEqual([[1, 1, 8, 0]]);
    expect(screen.getByText("Set 2 / 3")).toBeOnTheScreen();
    await previousSet();
    expect(screen.getByLabelText("More reps for set 1")).toBeDisabled();
  });

  test("UI-TT14 R-TRK-10 R-TRK-11: a ringing set stays shown, read-only, until Stop, then the block moves on", async () => {
    await bench3();
    await ring();
    expect(screen.getByText("Set 1 / 3")).toBeOnTheScreen();
    expect(screen.getByLabelText("More reps for set 1")).toBeDisabled();
    await fireEvent.press(screen.getByLabelText("Stop alarm"));
    expect(screen.getByText("Set 2 / 3")).toBeOnTheScreen();
  });

  test("UI-TT14 R-TRK-10: the last set stays shown when its timer finishes", async () => {
    await bench3();
    await fireEvent.press(skip(0));
    await fireEvent.press(skip(0));
    await ring();
    await fireEvent.press(screen.getByLabelText("Stop alarm"));
    expect(screen.getByText("Set 3 / 3")).toBeOnTheScreen();
    expect(screen.getByLabelText("Done")).toBeOnTheScreen();
  });

  test("UI-TT14 R-TRK-15: viewing another set, a ringing timer slides the block to its set with Stop visible, then to the next set once stopped", async () => {
    await bench3();
    await fireEvent.press(start(0));
    await nextSet();
    await nextSet();
    expect(screen.getByText("Set 3 / 3")).toBeOnTheScreen();
    await advance(60_000 + 250);
    // Set 1 rings: the block shows it, with its Stop button.
    expect(screen.getByText("Set 1 / 3")).toBeOnTheScreen();
    expect(screen.getByLabelText("Stop alarm")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("Stop alarm"));
    expect(screen.getByText("Set 2 / 3")).toBeOnTheScreen();
    expect(start(0)).toBeEnabled();
  });

  test("UI-TT14 R-TRK-15 R-TRK-11: volume-down stops a ringing set the user had stepped away from, and the block moves on", async () => {
    await bench3();
    await fireEvent.press(start(0));
    await nextSet();
    await advance(60_000 + 250);
    expect(screen.getByText("Set 1 / 3")).toBeOnTheScreen();
    expect(isVolumeArmed()).toBe(true);
    await act(async () => pressVolumeDown());
    expect(screen.getByText("Set 2 / 3")).toBeOnTheScreen();
  });

  test("UI-TT14 R-TRK-11: a timer that ended while the screen was away opens on the next set", async () => {
    at(NOW);
    await createPlan(planInput({ title: "Push", exercises: [ex("Bench", { sets: 2, restSecs: 60 })] }));
    await renderApp("/");
    await fireEvent.press(screen.getByText("Push"));
    await settle();
    await fireEvent.press(start(0));
    await goBack();
    advanceClock(120_000);
    await pressButton(/^Resume Push/);
    expect(screen.getByText("Set 2 / 2")).toBeOnTheScreen();
    expect(start(0)).toBeEnabled();
  });

  test("UI-TT14 R-TRK-10 R-TRK-12: a set left running keeps the values it showed, and is stored with them when its timer ends away", async () => {
    at(NOW);
    await createPlan(planInput({ title: "Push", exercises: [ex("Bench", { sets: 2, restSecs: 60 })] }));
    await renderApp("/");
    await fireEvent.press(screen.getByText("Push"));
    await settle();
    await typeWeight(1, "55");
    await fireEvent.press(screen.getByLabelText("More reps for set 1"));
    await fireEvent.press(start(0));
    await goBack();
    advanceClock(120_000);
    await pressButton(/^Resume Push/);
    expect(sessionSets(1)).toEqual([[1, 1, 9, 55]]);
  });
});

describe("un-recording a finished set", () => {
  /** Bench 3 sets at 60 s, on its tracking screen. */
  async function bench3() {
    at(NOW);
    const plan = await createPlan(planInput({ title: "Push", exercises: [ex("Bench", { sets: 3, restSecs: 60 })] }));
    const session = await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    return { plan, session };
  }

  const holdBadge = (name: "Done" | "Skipped") => hold(screen.getByRole("button", { name }));

  test("UI-TT22 R-TRK-8 R-TRK-10 R-SES-RECORD: holding the last skipped set's badge deletes its row and reopens it with its values, on the same set, with one pulse", async () => {
    const { session } = await bench3();
    await typeWeight(1, "50");
    await fireEvent.press(screen.getByLabelText("More reps for set 1"));
    await fireEvent.press(skip(0));
    expect(sessionSets(session)).toEqual([[1, 1, 9, 50]]);
    await previousSet(0);
    const log = recordWrites();
    await holdBadge("Skipped");
    expect(log.writes()).toEqual([{ table: "SessionSet", operation: "DELETE", rowId: 1, changed: [] }]);
    expect(sessionSets(session)).toEqual([]);
    expect(pulses()).toBe(1);
    expect(screen.getByText("Set 1 / 3")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Skipped")).not.toBeOnTheScreen();
    expect(start(0)).toBeEnabled();
    expect(skip(0)).toBeEnabled();
    expect(screen.getByText("1:00")).toBeOnTheScreen();
    expect(screen.getByText("9 reps")).toBeOnTheScreen();
    expect(screen.getByLabelText("Type weight for set 1")).toHaveTextContent("50");
    expect(screen.getByLabelText("More reps for set 1")).toBeEnabled();
    // It can be recorded again, with new values.
    await fireEvent.press(screen.getByLabelText("Fewer reps for set 1"));
    await fireEvent.press(skip(0));
    expect(sessionSets(session)).toEqual([[1, 1, 8, 50]]);
  });

  test("UI-TT22 R-TRK-8 R-TRK-11: a set done after Stop can be un-recorded the same way", async () => {
    const { session } = await bench3();
    await ring();
    await fireEvent.press(screen.getByLabelText("Stop alarm"));
    expect(screen.getByText("Set 2 / 3")).toBeOnTheScreen();
    await previousSet(0);
    await holdBadge("Done");
    expect(sessionSets(session)).toEqual([]);
    expect(pulses()).toBe(1);
    expect(screen.getByText("Set 1 / 3")).toBeOnTheScreen();
    expect(start(0)).toBeEnabled();
  });

  test("UI-TT23 R-TRK-8: an earlier finished set, a finished set whose next timer runs, a ringing timer and a tap do nothing, with no pulse", async () => {
    const { session } = await bench3();
    await fireEvent.press(skip(0));
    await fireEvent.press(skip(0));
    // Set 1 is no longer the last stored set: its badge is no button.
    await previousSet(0);
    await previousSet(0);
    expect(screen.getByText("Set 1 / 3")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Skipped" })).toBeNull();
    // A tap on the last one does nothing.
    await nextSet(0);
    await fireEvent.press(screen.getByRole("button", { name: "Skipped" }));
    expect(sessionSets(session)).toHaveLength(2);

    // Set 3 running: set 2 can't be un-recorded.
    await nextSet(0);
    await fireEvent.press(start(0));
    await previousSet(0);
    expect(screen.queryByRole("button", { name: "Skipped" })).toBeNull();

    // Set 3 ringing: its stop control offers no hold.
    await advance(60_000 + 250);
    expect(screen.getByRole("button", { name: "Stop alarm" }).props.accessibilityActions).toBeUndefined();
    expect(sessionSets(session)).toHaveLength(3);
    expect(pulses()).toBe(0);
    await fireEvent.press(screen.getByLabelText("Stop alarm"));
  });

  test("UI-TT24 R-LAYER-2: a failed un-record alerts 'Could not remove set' and reloads; its only pulse is the hold's, given when recognised", async () => {
    const { session } = await bench3();
    await fireEvent.press(skip(0));
    await previousSet(0);
    const restore = failOn("SessionSet", "DELETE");
    await holdBadge("Skipped");
    await expectDialog("Could not remove set", "injected");
    await pressDialogButton("OK");
    restore();
    expect(sessionSets(session)).toEqual([[1, 1, 8, 0]]);
    expect(pulses()).toBe(1);
    // Reloaded: the card opens on the first open set, set 1 still skipped.
    expect(screen.getByText("Set 2 / 3")).toBeOnTheScreen();
    await previousSet(0);
    expect(screen.getByLabelText("Skipped")).toBeOnTheScreen();
  });

  test("UI-TT25 R-TRK-10 R-TRK-12: an un-recorded set, after leaving and returning, is open and shows its seed", async () => {
    at(NOW);
    await createPlan(planInput({ title: "Push", exercises: [ex("Bench", { sets: 2, restSecs: 60 })] }));
    await renderApp("/");
    await fireEvent.press(screen.getByText("Push"));
    await settle();
    await typeWeight(1, "50");
    await fireEvent.press(skip(0));
    await previousSet(0);
    await holdBadge("Skipped");
    expect(screen.getByLabelText("Type weight for set 1")).toHaveTextContent("50");
    await goBack();
    await pressButton(/^Resume Push/);
    expect(screen.getByText("Set 1 / 2")).toBeOnTheScreen();
    expect(start(0)).toBeEnabled();
    expect(screen.getByLabelText("Type weight for set 1")).toHaveTextContent("0");
    expect(screen.getByText("8 reps")).toBeOnTheScreen();
  });
});

describe("holding Skip", () => {
  const holdSkip = (index = 0) => hold(skip(index));

  test("UI-TT26 R-TRK-8 R-TRK-10: holding Skip stores the set with 0 reps and its shown weight as soon as the hold is recognised, skipped and read-only, slides on and pulses once", async () => {
    const { session } = await tracking();
    await typeWeight(1, "50");
    expect(screen.getAllByText("8 reps")[0]).toBeOnTheScreen();
    const log = recordWrites();
    const { lift } = await startHold(skip(0));
    expect(setWrites(log)).toEqual([{ table: "SessionSet", operation: "INSERT", rowId: 1, changed: [] }]);
    expect(sessionSets(session)).toEqual([[1, 1, 0, 50]]);
    expect(pulses()).toBe(1);
    // Lifting the finger presses nothing, the next set's Skip included.
    await lift();
    expect(sessionSets(session)).toEqual([[1, 1, 0, 50]]);
    expect(pulses()).toBe(1);
    expect(screen.getByText("Set 2 / 2")).toBeOnTheScreen();
    expect(start(0)).toBeEnabled();
    await previousSet(0);
    expect(screen.getByLabelText("Skipped")).toBeOnTheScreen();
    expect(screen.getAllByText("0 reps")[0]).toBeOnTheScreen();
    expect(screen.getAllByLabelText("More reps for set 1")[0]).toBeDisabled();
  });

  test("UI-TT26 R-TRK-10: a tap on Skip stores the reps shown, with no pulse", async () => {
    const { session } = await tracking();
    await fireEvent.press(skip(0));
    expect(sessionSets(session)).toEqual([[1, 1, 8, 0]]);
    expect(pulses()).toBe(0);
  });

  test("UI-TT26 R-TRK-8: a hold while another timer runs changes nothing", async () => {
    const { session } = await tracking();
    await fireEvent.press(start(1));
    const log = recordWrites();
    await holdSkip(0);
    expect(log.writes()).toEqual([]);
    expect(sessionSets(session)).toEqual([]);
    expect(pulses()).toBe(0);
    expect(screen.getAllByText("8 reps")[0]).toBeOnTheScreen();
    expect(screen.getByText("Set 1 / 2")).toBeOnTheScreen();
  });

  test("UI-TT26 R-LAYER-2: a failed write alerts 'Could not save set' and reloads the database values", async () => {
    const { session } = await tracking();
    const restore = failOn("SessionSet", "INSERT");
    await holdSkip(0);
    await expectDialog("Could not save set", "injected");
    await pressDialogButton("OK");
    restore();
    expect(await screen.findAllByText("8 reps")).not.toHaveLength(0);
    expect(skip(0)).toBeEnabled();
    expect(screen.getByText("Set 1 / 2")).toBeOnTheScreen();
    expect(sessionSets(session)).toEqual([]);
  });
});

describe("ending a rest early", () => {
  test("UI-TT27 R-TRK-8 R-TRK-10: a tap with 8 s left records the shown values, shows Done without vibrating, slides on and frees the next timer", async () => {
    const { session } = await tracking();
    await typeWeight(1, "50");
    await fireEvent.press(start(0));
    await advance(52_000);
    const log = recordWrites();
    await fireEvent.press(screen.getByRole("button", { name: "Resting" }));
    expect(setWrites(log)).toEqual([{ table: "SessionSet", operation: "INSERT", rowId: 1, changed: [] }]);
    expect(sessionSets(session)).toEqual([[1, 1, 8, 50]]);
    expect(screen.queryByLabelText("Resting")).not.toBeOnTheScreen();
    expect(screen.queryByLabelText("Stop alarm")).not.toBeOnTheScreen();
    expect(screen.getByText("Set 2 / 2")).toBeOnTheScreen();
    expect(start(0)).toBeEnabled();
    expect(start(1)).toBeEnabled();
    // Its end passes with nothing left to ring.
    await advance(10_000);
    expect(Vibration.vibrate).not.toHaveBeenCalled();
    await previousSet(0);
    expect(screen.getByLabelText("Done")).toBeOnTheScreen();
    expect(screen.getAllByLabelText("More reps for set 1")[0]).toBeDisabled();
  });

  test("UI-TT27 R-TRK-8: a tap with 40 s left changes nothing", async () => {
    const { session } = await tracking();
    await fireEvent.press(start(0));
    await advance(20_000);
    const log = recordWrites();
    await fireEvent.press(screen.getByRole("button", { name: "Resting" }));
    expect(screen.getByLabelText("Resting")).toBeOnTheScreen();
    expect(screen.getByText("0:40")).toBeOnTheScreen();
    expect(screen.getByText("Set 1 / 2")).toBeOnTheScreen();
    expect(log.writes()).toEqual([]);
    expect(sessionSets(session)).toEqual([]);
  });

  test("UI-TT27 R-TRK-8: a 10 s rest can be ended at once", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 2, restSecs: 10 })] }));
    const session = await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    await fireEvent.press(start(0));
    await fireEvent.press(screen.getByRole("button", { name: "Resting" }));
    expect(sessionSets(session)).toEqual([[1, 1, 8, 0]]);
    expect(screen.getByText("Set 2 / 2")).toBeOnTheScreen();
    expect(Vibration.vibrate).not.toHaveBeenCalled();
  });
});

describe("a stopped alarm winds down", () => {
  const Reanimated = jest.requireMock("react-native-reanimated");
  let ends: ((finished: boolean) => void)[];

  /** From now on, animations report their end only when `windDown` says so, as on a device. */
  function holdAnimations() {
    ends = [];
    jest.spyOn(Reanimated, "withTiming").mockImplementation((...args: unknown[]) => {
      const [toValue, , callback] = args as [number, unknown, ((finished: boolean) => void) | undefined];
      if (callback) ends.push(callback);
      return toValue;
    });
  }

  /**
   * Every held animation ends: the stopped hourglass completes its half turn,
   * then the carousel slide it starts.
   */
  async function windDown() {
    do await act(async () => ends.splice(0).forEach((end) => end(true)));
    while (ends.length > 0);
  }

  afterEach(() => jest.restoreAllMocks());

  /** Bench 3 sets at 60 s, on its tracking screen, set 1 ringing. */
  async function ringing() {
    at(NOW);
    const plan = await createPlan(planInput({ title: "Push", exercises: [ex("Bench", { sets: 3, restSecs: 60 })] }));
    const session = await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    await ring();
    holdAnimations();
    return session;
  }

  test.each([
    ["Stop", () => fireEvent.press(screen.getByLabelText("Stop alarm"))],
    ["volume-down", () => act(async () => pressVolumeDown())],
  ] as const)("UI-TT28 R-TRK-11 R-TRK-15: %s ends the vibration at once, and the card slides on only once the hourglass has wound down", async (_name, end) => {
    const session = await ringing();
    await end();
    expect(Vibration.cancel).toHaveBeenCalled();
    expect(isVolumeArmed()).toBe(false);
    expect(sessionSets(session)).toEqual([[1, 1, 8, 0]]);
    // Still on set 1, its red hourglass finishing its turn.
    expect(screen.getByText("Set 1 / 3")).toBeOnTheScreen();
    expect(screen.getByLabelText("Done")).toBeOnTheScreen();
    await windDown();
    expect(screen.getByText("Set 2 / 3")).toBeOnTheScreen();
    expect(start(0)).toBeEnabled();
  });

  test("UI-TT28 R-TRK-15: without the wind-down's end, the card slides on after the timeout, once", async () => {
    await ringing();
    await fireEvent.press(screen.getByLabelText("Stop alarm"));
    await advance(SETTLE_TIMEOUT_MS - 1);
    expect(screen.getByText("Set 1 / 3")).toBeOnTheScreen();
    await advance(1);
    expect(screen.getByText("Set 2 / 3")).toBeOnTheScreen();
    // A late end changes nothing more.
    await nextSet(0);
    await windDown();
    expect(screen.getByText("Set 3 / 3")).toBeOnTheScreen();
  });

  test("UI-TT28 R-TRK-11 R-TRK-12: leaving the screen while ringing needs no slide: the screen opens on the first open set and stays where the user puts it", async () => {
    at(NOW);
    await createPlan(planInput({ title: "Push", exercises: [ex("Bench", { sets: 3, restSecs: 60 })] }));
    await renderApp("/");
    await fireEvent.press(screen.getByText("Push"));
    await settle();
    await ring();
    holdAnimations();
    await goBack();
    expect(Vibration.cancel).toHaveBeenCalled();
    await pressButton(/^Resume Push/);
    expect(screen.getByText("Set 2 / 3")).toBeOnTheScreen();
    await nextSet(0);
    await advance(SETTLE_TIMEOUT_MS + 500);
    await windDown();
    expect(screen.getByText("Set 3 / 3")).toBeOnTheScreen();
  });
});

describe("early completion", () => {
  test("UI-TT15 R-TRK-14 R-SES-COMPLETE: Complete records the rest with 0 reps, the shown set at the weight it shows and the others at their seeds", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 4, restSecs: 60 })] }));
    await trackSession(plan, { at: "2026-10-01T10:00:00.000Z", sets: [[50, 55, 60, 65]] });
    at(NOW);
    const session = await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    await fireEvent.press(skip(0));
    await fireEvent.press(skip(0));
    await typeWeight(3, "62.5");
    await fireEvent.press(screen.getByLabelText("Complete workout"));
    await expectDialog("Complete workout?", "2 sets haven't been recorded. They are saved with 0 reps.");
    await pressDialogButton("Complete");
    await settle();
    expect(sessionSets(session)).toEqual([
      [1, 1, 8, 50],
      [1, 2, 8, 55],
      [1, 3, 0, 62.5],
      [1, 4, 0, 65],
    ]);
  });

  test("UI-TT15 R-HOME-7 R-SES-COMPLETE: completing from home's in-progress choice stores every unrecorded set with 0 reps and its seed", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ title: "Push", exercises: [ex("Bench", { sets: 2 })] }));
    await trackSession(plan, { at: "2026-10-01T10:00:00.000Z", sets: [[40, 45]] });
    at(NOW);
    const session = await trackSession(plan, { at: NOW, end: null, sets: [[42.5]] });
    await renderApp("/");
    await fireEvent(screen.getByRole("button", { name: /^Resume Push/ }), "longPress");
    await expectDialog("In progress: Push");
    await pressDialogButton("Complete");
    await settle();
    expect(sessionSets(session)).toEqual([
      [1, 1, 8, 42.5],
      [1, 2, 0, 45],
    ]);
  });
});
