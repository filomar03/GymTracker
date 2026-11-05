import { screen } from "@testing-library/react-native";

import { startSession } from "@/services/tracking";
import { createPlan } from "@/services/workout";

import { ex, planInput } from "../../test/factories";
import { advance, renderApp } from "../../test/render";
import { advanceClock, at } from "../../test/time";

const NOW = "2026-10-30T12:00:00.000Z";
const MINUTE = 60_000;

/** A session started at NOW and opened `agoMs` later, on its tracking screen. */
async function trackingSince(agoMs: number) {
  at(NOW);
  const plan = await createPlan(planInput({ title: "Push", exercises: [ex("Bench", { sets: 1, restSecs: 60 })] }));
  await startSession(plan);
  advanceClock(agoMs);
  await renderApp(`/workouts/tracking/${plan}`);
}

describe("elapsed minutes", () => {
  test("UI-TE01 R-TRK-1: the title is followed by the minutes since the session started", async () => {
    await trackingSince(12 * MINUTE);
    expect(screen.getByText("Push")).toBeOnTheScreen();
    expect(screen.getByText("12 min")).toBeOnTheScreen();
  });

  test("UI-TE02 R-TRK-1: the figure advances with no timer running and no user action", async () => {
    await trackingSince(12 * MINUTE);
    expect(screen.getByText("12 min")).toBeOnTheScreen();
    await advance(MINUTE);
    expect(screen.getByText("13 min")).toBeOnTheScreen();
    expect(screen.queryByText("12 min")).toBeNull();
  });

  test("UI-TE03 R-TRK-1: a session that just started shows 1 min", async () => {
    await trackingSince(3_000);
    expect(screen.getByText("1 min")).toBeOnTheScreen();
  });
});
