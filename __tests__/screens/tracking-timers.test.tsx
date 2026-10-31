import { act, fireEvent, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import { Vibration } from "react-native";

import { deleteSession, startSession } from "@/services/tracking";
import { createPlan } from "@/services/workout";

import { recordWrites, sql } from "../../test/db";
import { ex, planInput, sessionFeedback, sessionSets } from "../../test/factories";
import { setAppState } from "../../test/mocks/app-state";
import { isVolumeArmed, pressVolumeDown } from "../../test/mocks/volume-key";
import {
  advance,
  doubleTap,
  expectDialog,
  goBack,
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
  test("UI-TT01 R-TRK-8: only the first timer can be started or skipped", async () => {
    await tracking();
    expect(start(0)).toBeEnabled();
    expect(skip(0)).toBeEnabled();
    expect(start(1)).toBeDisabled();
    expect(skip(1)).toBeDisabled();
    expect(start(2)).toBeDisabled();
  });

  test("UI-TT01 R-TRK-8: timers follow screen order across sets and exercises", async () => {
    await tracking();
    await fireEvent.press(skip(0));
    // The first timer is now "Skipped": the next one is first in the list.
    expect(start(0)).toBeEnabled();
    expect(start(1)).toBeDisabled();
    await fireEvent.press(skip(0));
    expect(start(0)).toBeEnabled();
    await fireEvent.press(skip(0));
    expect(screen.queryByLabelText("Start rest timer")).not.toBeOnTheScreen();
    expect(screen.getAllByText("Skipped")).toHaveLength(3);
  });

  test("UI-TT01 R-TRK-8: one timer runs at a time", async () => {
    await tracking();
    await fireEvent.press(start(0));
    expect(screen.getByText("Resting")).toBeOnTheScreen();
    expect(enabledStarts()).toBe(0);
    expect(screen.getAllByLabelText("Skip rest timer").every((button) => button.props.accessibilityState?.disabled)).toBe(true);
  });
});

describe("running and ringing", () => {
  test("UI-TT02 R-TRK-9: running shows the countdown", async () => {
    await tracking();
    await fireEvent.press(start(0));
    expect(screen.getByText("Resting")).toBeOnTheScreen();
    await advance(1000);
    expect(screen.getByText("0:59")).toBeOnTheScreen();
    await advance(29_000);
    // Row's idle timer also reads 0:30.
    expect(screen.getAllByText("0:30")).toHaveLength(2);
    expect(Vibration.vibrate).not.toHaveBeenCalled();
  });

  test("UI-TT02 R-TRK-10 R-TRK-11: at zero the timer rings: it vibrates in a loop, arms volume-down and writes the set", async () => {
    const { session } = await tracking();
    await typeWeight(2, "50");
    const log = recordWrites();
    await ring();
    expect(screen.getByLabelText("Stop alarm")).toBeOnTheScreen();
    expect(Vibration.vibrate).toHaveBeenCalledTimes(1);
    expect(Vibration.vibrate).toHaveBeenCalledWith([0, 800, 400], true);
    expect(isVolumeArmed()).toBe(true);
    // An untouched seed is written too: one UPDATE on the first set, with nothing changed.
    expect(log.writes().filter((write) => write.table === "SessionSet")).toEqual([
      { table: "SessionSet", operation: "UPDATE", rowId: 1, changed: [] },
    ]);
    expect(sessionSets(session)[0]).toEqual([1, 1, 8, 0]);
    await fireEvent.press(screen.getByLabelText("Stop alarm"));
  });

  test("UI-TT03 R-TRK-10: Skip writes the set immediately", async () => {
    await tracking();
    const log = recordWrites();
    await fireEvent.press(skip(0));
    expect(log.writes()).toEqual([{ table: "SessionSet", operation: "UPDATE", rowId: 1, changed: [] }]);
    expect(screen.getByText("Skipped")).toBeOnTheScreen();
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
    expect(screen.getByText("Done")).toBeOnTheScreen();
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
    expect(screen.getByText("Done")).toBeOnTheScreen();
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
    expect(screen.getAllByText("Done")).toHaveLength(1);
    expect(screen.queryByLabelText("Stop alarm")).not.toBeOnTheScreen();
    expect(Vibration.vibrate).not.toHaveBeenCalled();
    expect(log.writes().filter((write) => write.table === "SessionSet").map((write) => write.rowId)).toEqual([1]);
  });

  test.failing("UI-TT07 KB-4 R-TRK-11: a timer that expires while the app is in the background finishes as Done without ringing on return", async () => {
    await tracking();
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
    expect(screen.getByText("Done")).toBeOnTheScreen();
  });

  test("UI-TT09 SG-14 R-TRK-7: with rest 0, Rest moves to ringing on the next tick", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 1, restSecs: 0 })] }));
    await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    await fireEvent.press(start(0));
    expect(screen.getByText("Resting")).toBeOnTheScreen();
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
    expect(screen.getByText("Skipped")).toBeOnTheScreen();
    expect(screen.getByText("Resting")).toBeOnTheScreen();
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
    expect(screen.queryByText("Skipped")).not.toBeOnTheScreen();
    expect(screen.getAllByLabelText("Start rest timer")).toHaveLength(2);
  });
});

describe("Complete", () => {
  const complete = () => fireEvent.press(screen.getByLabelText("Complete workout"));

  test("UI-TT10 R-TRK-14: Complete with unfinished timers asks 'Complete workout?', stating how many", async () => {
    await tracking();
    await complete();
    await expectDialog("Complete workout?", "3 rest timers haven't finished.");
    await pressDialogButton("Cancel");
    await fireEvent.press(skip(0));
    await fireEvent.press(skip(0));
    await complete();
    await expectDialog("Complete workout?", "1 rest timer hasn't finished.");
    await pressDialogButton("Cancel");
  });

  test("UI-TT10 R-TRK-14: Cancel changes nothing", async () => {
    const { plan } = await tracking();
    await complete();
    await expectDialog("Complete workout?");
    await pressDialogButton("Cancel");
    expect(sql("SELECT ended_at FROM Session")).toEqual([{ ended_at: null }]);
    expect(screen).toHavePathname(`/workouts/tracking/${plan}`);
  });

  test("UI-TT11 R-TRK-13 R-TRK-14 R-SES-COMPLETE: confirming writes the focused feedback, sets ended_at and writes no set values", async () => {
    const { session } = await trackingFromHome();
    await fireEvent.changeText(screen.getAllByPlaceholderText("Feedback")[1], "still typing");
    const log = recordWrites();
    await complete();
    await expectDialog("Complete workout?");
    await pressDialogButton("Complete");
    await settle();
    expect(sessionFeedback(session)).toEqual([null, "still typing"]);
    expect(sql<{ ended_at: string | null }>("SELECT ended_at FROM Session")[0].ended_at).not.toBeNull();
    expect(log.writes().filter((write) => write.table === "SessionSet")).toEqual([]);
    expect(screen).toHavePathname("/workouts");
  });

  test("UI-TT11 R-TRK-14: Complete stops any ringing and leaves the screen", async () => {
    await trackingFromHome();
    await ring();
    expect(screen.getByLabelText("Stop alarm")).toBeOnTheScreen();
    await complete();
    await expectDialog("Complete workout?", "1 rest timer hasn't finished.");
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

  test.failing("UI-TT12 KB-8 R-TRK-14: a double tap on 'Complete workout' leaves the screen exactly once", async () => {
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
