import { fireEvent, screen, within } from "@testing-library/react-native";

import * as workoutService from "@/services/workout";
import { createPlan, deletePlan, modifyPlan } from "@/services/workout";

import { allowNaNBind, snapshotDb, sql } from "../../test/db";
import { createChain, ex, planInput, trackSession } from "../../test/factories";
import {
  currentAlert,
  doubleTap,
  expectDialog,
  goBack,
  longPressCard,
  pressButton,
  pressDialogButton,
  renderApp,
  settle,
} from "../../test/render";
import { at } from "../../test/time";

const hiddenOf = (id: number) => sql<{ hidden: number }>("SELECT hidden FROM WorkoutPlan WHERE id = ?", [id])[0]?.hidden;

/** v1 → v2 → v3, titled by version, with v3 active. */
async function threeVersions(): Promise<[number, number, number]> {
  const v1 = await createPlan(planInput({ title: "v1", exercises: [ex("A")] }));
  const v2 = await modifyPlan(v1, planInput({ title: "v2", exercises: [ex("B")] }));
  const v3 = await modifyPlan(v2, planInput({ title: "v3", exercises: [ex("C")] }));
  return [v1, v2, v3];
}

/** Opens the view of the active plan from home. */
async function openView(title: string) {
  await renderApp("/");
  await longPressCard(title);
  await expectDialog(title);
  await pressDialogButton("View");
  await settle();
}

describe("view screen", () => {
  test("UI-V01 R-VIEW-1: the title and the exercise blocks in order, with tips only when present", async () => {
    const id = await createPlan(
      planInput({ title: "Push", exercises: [ex("Bench", { tips: "elbows in", sets: 3, reps: 8, restSecs: 90 }), ex("Row", { sets: 4, reps: 10, restSecs: 60, rir: 1 })] }),
    );
    await renderApp(`/workouts/view/${id}`);
    expect(await screen.findByText("Push")).toBeOnTheScreen();
    expect(screen.getAllByText(/^(Bench|Row)$/).map((node) => node.children.join(""))).toEqual(["Bench", "Row"]);
    expect(screen.getByText("elbows in")).toBeOnTheScreen();
    expect(screen.getByText("3 sets · 8 reps · RIR 2 · rest 90 s")).toBeOnTheScreen();
    expect(screen.getByText("4 sets · 10 reps · RIR 1 · rest 60 s")).toBeOnTheScreen();
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
  });

  test("UI-V01 R-VIEW-1 R-DB-RIR: an archived version shows its own RIR target, not the later one", async () => {
    const v1 = await createPlan(planInput({ title: "Push", exercises: [ex("Bench", { sets: 3, reps: 8, restSecs: 90, rir: 2 })] }));
    const v2 = await modifyPlan(v1, planInput({ title: "Push", exercises: [ex("Bench", { sets: 3, reps: 8, restSecs: 90, rir: 1 })] }));
    expect(hiddenOf(v1)).toBe(1);
    await renderApp(`/workouts/view/${v1}`);
    expect(await screen.findByText("3 sets · 8 reps · RIR 2 · rest 90 s")).toBeOnTheScreen();
    expect(v2).not.toBe(v1);
  });

  test("UI-V01 R-VIEW-1: the 'From:' link opens the parent, also when archived", async () => {
    const [v1, v2] = await threeVersions();
    await renderApp(`/workouts/view/${v2}`);
    expect(hiddenOf(v1)).toBe(1);
    await fireEvent.press(await screen.findByRole("link", { name: "From: v1" }));
    await settle();
    expect(screen).toHavePathname(`/workouts/view/${v1}`);
    expect(screen.getByText("A")).toBeOnTheScreen();
  });

  test("UI-V02 R-VIEW-2 R-VIEW-5: a missing plan shows 'Plan not found', with the X in the app bar", async () => {
    await renderApp("/workouts/view/999");
    expect(await screen.findByText("Plan not found")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
  });

  test("UI-V02 SG-11 R-VIEW-2 R-VIEW-5: an id of abc shows 'Plan not found', with the X in the app bar", async () => {
    allowNaNBind();
    await renderApp("/workouts/view/abc");
    expect(await screen.findByText("Plan not found")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
  });

  test("UI-V03 R-VIEW-3: Reactivate never appears on an active plan, even with an archived parent", async () => {
    const [, , v3] = await threeVersions();
    await renderApp(`/workouts/view/${v3}`);
    expect(await screen.findByRole("link", { name: "From: v2" })).toBeOnTheScreen();
    expect(screen.queryByLabelText("Reactivate")).not.toBeOnTheScreen();
  });

  test("UI-V03 R-VIEW-3 R-PLAN-REACTIVATE: on an archived plan with no child, it confirms 'This version becomes the active version again.'", async () => {
    const id = await createPlan(planInput({ title: "Solo" }));
    await trackSession(id, { at: "2026-10-01T10:00:00.000Z" });
    await deletePlan(id);
    await renderApp(`/workouts/view/${id}`);
    await pressButton("Reactivate");
    await expectDialog("Reactivate Solo?", "This version becomes the active version again.");
    await pressDialogButton("Cancel");
  });

  test("UI-V03 R-VIEW-3 R-PLAN-REACTIVATE: on an archived plan with a child, it confirms 'A copy of this version becomes the active version of the plan.'", async () => {
    const [v1] = await threeVersions();
    await renderApp(`/workouts/view/${v1}`);
    await pressButton("Reactivate");
    await expectDialog("Reactivate v1?", "A copy of this version becomes the active version of the plan.");
    await pressDialogButton("Cancel");
  });

  test("UI-V04 R-VIEW-3 R-PLAN-REACTIVATE: confirming reactivates and leaves the screen", async () => {
    const [v1, , v3] = await threeVersions();
    await renderApp("/");
    await longPressCard("v3");
    await expectDialog("v3");
    await pressDialogButton("View");
    await settle();
    await fireEvent.press(screen.getByRole("link", { name: "From: v2" }));
    await settle();
    await fireEvent.press(screen.getByRole("link", { name: "From: v1" }));
    await settle();
    expect(screen).toHavePathname(`/workouts/view/${v1}`);
    await pressButton("Reactivate");
    await expectDialog("Reactivate v1?");
    await pressDialogButton("Reactivate");
    await settle();
    expect(screen).not.toHavePathname(`/workouts/view/${v1}`);
    expect(hiddenOf(v3)).toBe(1);
    expect(sql("SELECT title FROM WorkoutPlan WHERE hidden = 0")).toEqual([{ title: "v1" }]);
  });

  test("UI-V04 R-VIEW-3: cancelling changes nothing", async () => {
    const [v1] = await threeVersions();
    await renderApp(`/workouts/view/${v1}`);
    const before = snapshotDb();
    await pressButton("Reactivate");
    await expectDialog("Reactivate v1?");
    await pressDialogButton("Cancel");
    expect(snapshotDb()).toEqual(before);
    expect(screen).toHavePathname(`/workouts/view/${v1}`);
  });

  test("UI-V04 R-VIEW-3 R-NAV-4: double-tapping confirm reactivates once", async () => {
    const [v1] = await createChain(2, planInput({ title: "Twice" }));
    await renderApp("/");
    await longPressCard("Twice");
    await expectDialog("Twice");
    await pressDialogButton("View");
    await settle();
    await fireEvent.press(screen.getByRole("link", { name: "From: Twice" }));
    await settle();
    expect(screen).toHavePathname(`/workouts/view/${v1}`);
    const plansBefore = sql("SELECT id FROM WorkoutPlan").length;
    await pressButton("Reactivate");
    await expectDialog("Reactivate Twice?");
    await doubleTap(within(currentAlert()!).getByLabelText("Reactivate"));
    await settle();
    expect(sql("SELECT id FROM WorkoutPlan")).toHaveLength(plansBefore + 1);
  });

  test("UI-V05 R-VIEW-4: data refetches on focus: reactivating from a deeper parent view shows when going back", async () => {
    const id = await createPlan(planInput({ title: "Root" }));
    await trackSession(id, { at: "2026-10-01T10:00:00.000Z" });
    const child = await modifyPlan(id, planInput({ title: "Child", exercises: [ex("Other")] }));
    await trackSession(child, { at: "2026-10-02T10:00:00.000Z" });
    await deletePlan(child);
    at("2026-10-03T10:00:00.000Z");
    // Child is an archived tail: nothing active, so its view offers Reactivate.
    await renderApp(`/workouts/view/${child}`);
    expect(await screen.findByLabelText("Reactivate")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "From: Root" }));
    await settle();
    await pressButton("Reactivate");
    await expectDialog("Reactivate Root?");
    await pressDialogButton("Reactivate");
    await settle();
    // Back on Child's view: it now has a child of its own, and its state is read again.
    expect(screen).toHavePathname(`/workouts/view/${child}`);
    await pressButton("Reactivate");
    await expectDialog("Reactivate Child?", "A copy of this version becomes the active version of the plan.");
    await pressDialogButton("Cancel");
  });

  test("UI-V06 R-VIEW-5: X with one view acts like Back", async () => {
    await createPlan(planInput({ title: "Push" }));
    await openView("Push");
    await pressButton("Close");
    expect(screen).toHavePathname("/workouts");
  });

  test("UI-V06 R-VIEW-5: X after three views reached through parent links returns to the screen that opened the first", async () => {
    const [v1, v2, v3] = await threeVersions();
    await openView("v3");
    expect(screen).toHavePathname(`/workouts/view/${v3}`);
    await fireEvent.press(screen.getByRole("link", { name: "From: v2" }));
    await settle();
    expect(screen).toHavePathname(`/workouts/view/${v2}`);
    await fireEvent.press(screen.getByRole("link", { name: "From: v1" }));
    await settle();
    expect(screen).toHavePathname(`/workouts/view/${v1}`);
    await pressButton("Close");
    expect(screen).toHavePathname("/workouts");
  });

  test("UI-V06 R-VIEW-5: Back still closes one view", async () => {
    const [, v2, v3] = await threeVersions();
    await openView("v3");
    await fireEvent.press(screen.getByRole("link", { name: "From: v2" }));
    await settle();
    expect(screen).toHavePathname(`/workouts/view/${v2}`);
    await goBack();
    expect(screen).toHavePathname(`/workouts/view/${v3}`);
  });

  test("UI-V06 R-VIEW-5: X returns to the session that opened the first view", async () => {
    const id = await createPlan(planInput({ title: "Push" }));
    const session = await trackSession(id, { at: "2026-10-01T10:00:00.000Z" });
    await renderApp(`/progress/session/${session}?startedAt=2026-10-01T10:00:00.000Z`);
    await fireEvent.press(screen.getByRole("link"));
    await settle();
    expect(screen).toHavePathname(`/workouts/view/${id}`);
    await pressButton("Close");
    expect(screen).toHavePathname(`/progress/session/${session}`);
  });

  test("UI-V06 R-VIEW-5: X on a deep-linked view with nothing below falls back to Back", async () => {
    const id = await createPlan(planInput({ title: "Push" }));
    const app = await renderApp(`/workouts/view/${id}`);
    const routesBefore = app.getRouterState()?.routes.length;
    expect(routesBefore).toBe(1);
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    await pressButton("Close");
    // Nothing is below it, so Back has nowhere to go; the screen stays and nothing was dismissed.
    expect(app.getRouterState()?.routes.length).toBe(1);
    consoleError.mockRestore();
  });
});

describe("loading before the first frame", () => {
  test("UI-V07 R-VIEW-4: opening reads the plan once, and a return from a deeper view reads it once more", async () => {
    const [, v2, v3] = await threeVersions();
    await renderApp("/");
    const reads = jest.spyOn(workoutService, "getPlanDetail");
    await longPressCard("v3");
    await expectDialog("v3");
    await pressDialogButton("View");
    await settle();
    expect(reads.mock.calls).toEqual([[v3]]);
    await fireEvent.press(screen.getByRole("link", { name: "From: v2" }));
    await settle();
    expect(reads.mock.calls).toEqual([[v3], [v2]]);
    await goBack();
    expect(reads.mock.calls).toEqual([[v3], [v2], [v3]]);
  });

  test("UI-V07 R-VIEW-4: a read that fails on opening shows 'Could not load plan' once", async () => {
    await threeVersions();
    await renderApp("/");
    const reads = jest.spyOn(workoutService, "getPlanDetail").mockImplementation(() => {
      throw new Error("injected");
    });
    await longPressCard("v3");
    await expectDialog("v3");
    await pressDialogButton("View");
    await settle();
    await expectDialog("Could not load plan", "injected");
    await pressDialogButton("OK");
    await settle();
    expect(currentAlert()).toBeNull();
    expect(reads).toHaveBeenCalledTimes(1);
  });
});
