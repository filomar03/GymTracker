import { act, fireEvent, screen } from "@testing-library/react-native";
import { router } from "expo-router";

import { startSession } from "@/services/tracking";
import { createPlan } from "@/services/workout";

import { recordWrites } from "../../test/db";
import { ex, planInput, sessionSets, trackSession } from "../../test/factories";
import { currentAlert, dialogText, fireNativeSlider, pressButton, pressDialogButton, renderApp, settle, typeWeight } from "../../test/render";
import { at } from "../../test/time";

const NOW = "2026-10-21T10:00:00.000Z";

/** The tracking screen of a one-set plan. Returns the session id. */
async function trackOneSet(): Promise<number> {
  at(NOW);
  const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 1 })] }));
  const session = await startSession(plan);
  await renderApp(`/workouts/tracking/${plan}`);
  return session;
}

const storedWeight = (session: number) => sessionSets(session)[0][3];
/** Skips the shown timer: the set is stored with the weight it shows. */
const store = () => fireEvent.press(screen.getByLabelText("Skip rest timer"));

describe("typed weight", () => {
  test.each([
    ["1,5", 1.5],
    ["62.5", 62.5],
    [" 0 ", 0],
  ])("B-09 R-TRK-6: %j shows and stores %d", async (text, weight) => {
    const session = await trackOneSet();
    await typeWeight(1, text);
    await store();
    expect(storedWeight(session)).toBe(weight);
  });

  test.each(["", "abc", "-1", "1,5,5", "Infinity"])("B-09 R-TRK-6: %j writes nothing and restores the label", async (text) => {
    await trackOneSet();
    const log = recordWrites();
    await typeWeight(1, text);
    expect(log.writes()).toEqual([]);
    expect(screen.getByLabelText("Type weight for set 1")).toHaveTextContent("0");
    expect(screen.queryByLabelText("Weight for set 1")).not.toBeOnTheScreen();
  });

  test("B-10 SG-13: '1e3' stores 1000", async () => {
    const session = await trackOneSet();
    await typeWeight(1, "1e3");
    await store();
    expect(storedWeight(session)).toBe(1000);
  });

  test.failing("B-10 KB-6 R-DB-WEIGHT: '1e306' must not store Infinity", async () => {
    const session = await trackOneSet();
    await typeWeight(1, "1e306");
    await store();
    // The strict adapter stops the Infinity at the bind, and the screen shows that error.
    const message = dialogText();
    if (currentAlert()) await pressDialogButton("OK");
    expect(message).not.toMatch(/Strict bind/);
    expect(Number.isFinite(storedWeight(session))).toBe(true);
  });

  test("B-11 R-DB-WEIGHT: a typed 62.12345 is stored as 62.123, and after leaving and returning the label shows 62.123", async () => {
    at(NOW);
    await createPlan(planInput({ title: "Push", exercises: [ex("Bench", { sets: 1 })] }));
    await renderApp("/");
    await fireEvent.press(screen.getByText("Push"));
    await settle();
    await typeWeight(1, "62.12345");
    await store();
    expect(storedWeight(1)).toBe(62.123);

    await act(async () => router.back());
    await settle();
    await pressButton(/^Resume Push/);
    expect(screen.getByLabelText("Type weight for set 1")).toHaveTextContent("62.123");
  });

  test("B-12 R-DB-WEIGHT R-TRK-4: a slider release with float noise is stored as 62.5", async () => {
    at(NOW);
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 1 })] }));
    await trackSession(plan, { at: "2026-10-20T10:00:00.000Z", sets: [[60]] });
    const session = await startSession(plan);
    await renderApp(`/workouts/tracking/${plan}`);
    await fireNativeSlider(0, "slidingComplete", 62.50000000001);
    await store();
    expect(storedWeight(session)).toBe(62.5);
    expect(screen.getByLabelText("Type weight for set 1")).toHaveTextContent("62.5");
  });
});
