import { fireEvent, screen } from "@testing-library/react-native";

import { createPlan } from "@/services/workout";

import { sql } from "../../test/db";
import { ex, planInput, trackSession } from "../../test/factories";
import { expectNoDialog, renderApp, settle } from "../../test/render";

const plan = (title: string) => createPlan(planInput({ title, exercises: [ex("Bench", { sets: 1 })] }));
const planCount = () => sql<{ n: number }>("SELECT COUNT(*) AS n FROM WorkoutPlan")[0].n;

describe("estimated duration wording", () => {
  test("UI-H19 R-HOME-2: a card reads 'N min estimated duration' (no ≈), 'No duration estimate' without history", async () => {
    const alpha = await plan("Alpha");
    await plan("Beta");
    await trackSession(alpha, { at: "2026-10-21T10:00:00.000Z", end: "2026-10-21T11:00:00.000Z" });
    await renderApp("/");
    expect(screen.getByText("60 min estimated duration")).toBeOnTheScreen();
    expect(screen.getByText("No duration estimate")).toBeOnTheScreen();
    expect(screen.queryByText(/≈/)).toBeNull();
  });
});

describe("the new-plan card", () => {
  test("UI-H16 R-HOME-1: tapping the card at the end of the list opens create", async () => {
    await plan("Alpha");
    await renderApp("/");
    await fireEvent.press(screen.getByRole("button", { name: "Create plan" }));
    await settle();
    expect(screen).toHavePathname("/workouts/create");
  });

  test("UI-H16 R-HOME-1: the card is the last one listed, after every plan card", async () => {
    await plan("Alpha");
    await plan("Beta");
    await renderApp("/");
    const tree = JSON.stringify(screen.toJSON());
    expect(tree.indexOf("Alpha")).toBeGreaterThan(-1);
    expect(tree.indexOf("Create plan")).toBeGreaterThan(tree.lastIndexOf("Alpha"));
    expect(tree.indexOf("Create plan")).toBeGreaterThan(tree.lastIndexOf("Beta"));
  });

  test("UI-H17 R-HOME-1: holding the card does nothing", async () => {
    await plan("Alpha");
    await renderApp("/");
    const before = planCount();
    await fireEvent(screen.getByRole("button", { name: "Create plan" }), "longPress");
    await settle();
    expectNoDialog();
    expect(screen).toHavePathname("/workouts");
    expect(planCount()).toBe(before);
  });

  test("UI-H18 R-HOME-4: with no plans the empty state shows and there is no new-plan card", async () => {
    await renderApp("/");
    expect(screen.getByText("No plans yet.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Create plan" })).toBeNull();
  });
});
