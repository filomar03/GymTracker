import { fireEvent, screen } from "@testing-library/react-native";

import { createPlan, modifyPlan } from "@/services/workout";

import { ex, planInput, trackSession } from "../../test/factories";
import {
  expectDialog,
  findHosts,
  goBack,
  headerTitles,
  longPressCard,
  pressButton,
  pressDialogButton,
  renderApp,
  settle,
} from "../../test/render";
import { pickDateTime } from "../../test/pickers";
import { at } from "../../test/time";

const NOW = "2026-10-29T14:32:00.000Z";
const WORKOUTS_TAB = "Workout plans, tab, 1 of 2";
const PROGRESS_TAB = "Progress, tab, 2 of 2";

const resumeCard = () => screen.queryByRole("button", { name: /^Resume / });

/** A session in progress, started now. */
async function inProgress(title = "Push") {
  at(NOW);
  const plan = await createPlan(planInput({ title, exercises: [ex("Bench", { sets: 1 })] }));
  const session = await trackSession(plan, { at: NOW, end: null });
  return { plan, session };
}

describe("structure", () => {
  test("UI-N01 R-NAV-1: / redirects to /workouts", async () => {
    await renderApp("/");
    expect(screen).toHavePathname("/workouts");
  });

  test("UI-N02 R-NAV-2: the tabs are Workouts and Progress, and nothing else", async () => {
    await renderApp("/");
    const tabs = screen.getAllByRole("button", { name: /, tab, / }).map((tab) => tab.props.accessibilityLabel);
    expect(tabs).toEqual([WORKOUTS_TAB, PROGRESS_TAB]);
  });

  test("UI-N02 R-NAV-2: the tabs switch between the two", async () => {
    await renderApp("/");
    await pressButton(PROGRESS_TAB);
    expect(screen).toHavePathname("/progress");
    await pressButton(WORKOUTS_TAB);
    expect(screen).toHavePathname("/workouts");
  });

  test.each([
    ["/workouts/create", "New plan"],
    ["/workouts/edit/1", "Edit plan"],
    ["/workouts/view/1", "Plan"],
    ["/workouts/tracking/1", "Workout"],
  ])("UI-N03 R-NAV-3: %s is titled %j", async (url, title) => {
    await createPlan(planInput());
    await renderApp(url);
    expect(headerTitles()).toContain(title);
  });
});

describe("the push animation", () => {
  /** The animation of every stack screen rendered, root and nested stacks alike (tab scenes are not in a stack). */
  const stackAnimations = () =>
    findHosts((_props, node) => node.type === "RNSScreen" && node.parent?.type === "RNSScreenStack").map((node) => node.props.stackAnimation);

  test("UI-N11 R-NAV-5: a screen pushed from a tab, and the tabs under it, slide across the full width", async () => {
    await createPlan(planInput());
    await renderApp("/");
    await pressButton("Create plan");
    expect(screen).toHavePathname("/workouts/create");
    const animations = stackAnimations();
    expect(animations.length).toBeGreaterThanOrEqual(2);
    expect(new Set(animations)).toEqual(new Set(["ios_from_right"]));
  });

  test("UI-N11 R-NAV-5: the day screen pushed inside the Progress tab slides across the full width", async () => {
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 1 })] }));
    await trackSession(plan, { at: "2026-10-29T08:00:00.000Z" });
    await trackSession(plan, { at: "2026-10-29T09:00:00.000Z" });
    at(NOW);
    await renderApp("/");
    await pressButton(PROGRESS_TAB);
    await pressButton("Thursday 29 October");
    expect(screen).toHavePathname("/progress/day/2026-10-29");
    const animations = stackAnimations();
    expect(animations.length).toBeGreaterThanOrEqual(3);
    expect(new Set(animations)).toEqual(new Set(["ios_from_right"]));
  });
});

describe("the Resume card", () => {
  test("UI-N04 R-HOME-8: it shows on Workouts, Progress and the day screen, and is the same element across tab switches", async () => {
    const plan = await createPlan(planInput({ exercises: [ex("Bench", { sets: 1 })] }));
    await trackSession(plan, { at: "2026-10-29T08:00:00.000Z" });
    await trackSession(plan, { at: "2026-10-29T09:00:00.000Z" });
    await trackSession(plan, { at: NOW, end: null });
    at(NOW);
    await renderApp("/");
    const onWorkouts = resumeCard();
    expect(onWorkouts).toBeOnTheScreen();
    await pressButton(PROGRESS_TAB);
    const onProgress = resumeCard();
    expect(onProgress).toBeOnTheScreen();
    expect(onProgress?.unstable_fiber?.stateNode).toBe(onWorkouts?.unstable_fiber?.stateNode);
    await pressButton("Thursday 29 October");
    expect(screen).toHavePathname("/progress/day/2026-10-29");
    expect(resumeCard()).toBeOnTheScreen();
  });

  test.each([
    ["create", "/workouts/create"],
    ["edit", "/workouts/edit/1"],
    ["view", "/workouts/view/1"],
    ["tracking", "/workouts/tracking/1"],
    ["session", "/progress/session/1"],
  ])("UI-N04 R-HOME-8: it is absent on the pushed %s screen", async (_name, url) => {
    await inProgress();
    await renderApp(url);
    expect(resumeCard()).not.toBeOnTheScreen();
  });

  test("UI-N04 R-HOME-8: pushing a screen over the tabs takes it away, and going back brings it back", async () => {
    await inProgress();
    await renderApp("/");
    expect(resumeCard()).toBeOnTheScreen();
    await pressButton("Create plan");
    expect(resumeCard()).not.toBeOnTheScreen();
    await goBack();
    expect(resumeCard()).toBeOnTheScreen();
  });

  test("UI-N05 R-CMP-RESUME: Complete from the hold dialog removes the card from every tab screen at once", async () => {
    await inProgress();
    await renderApp("/");
    await pressButton(PROGRESS_TAB);
    await fireEvent(resumeCard()!, "longPress");
    await expectDialog("In progress: Push");
    await pressDialogButton("Complete");
    expect(resumeCard()).not.toBeOnTheScreen();
    await pressButton(WORKOUTS_TAB);
    expect(resumeCard()).not.toBeOnTheScreen();
  });

  test("UI-N05 R-CMP-RESUME: Discard from the hold dialog removes the card from every tab screen at once", async () => {
    await inProgress();
    await renderApp("/");
    await fireEvent(resumeCard()!, "longPress");
    await expectDialog("In progress: Push");
    await pressDialogButton("Discard");
    await expectDialog("Discard this session?");
    await pressDialogButton("Discard");
    expect(resumeCard()).not.toBeOnTheScreen();
    await pressButton(PROGRESS_TAB);
    expect(resumeCard()).not.toBeOnTheScreen();
  });

  test("UI-N06 R-CMP-RESUME: the card refreshes when the tabs regain focus after tracking completes", async () => {
    await inProgress();
    await renderApp("/");
    await pressButton(/^Resume Push/);
    await fireEvent.press(screen.getByLabelText("Complete workout"));
    await expectDialog("Complete workout?");
    await pressDialogButton("Complete");
    await settle();
    expect(screen).toHavePathname("/workouts");
    expect(resumeCard()).not.toBeOnTheScreen();
  });

  test("UI-N07 R-CMP-RESUME: the card's title follows a title-only edit, after focus", async () => {
    await inProgress("Old");
    await renderApp("/");
    expect(screen.getByRole("button", { name: /^Resume Old/ })).toBeOnTheScreen();
    await longPressCard("Old");
    await expectDialog("Old");
    await pressDialogButton("Edit");
    await settle();
    await fireEvent.changeText(screen.getByPlaceholderText("Plan name"), "New");
    await pressButton("Save changes");
    expect(screen.getByRole("button", { name: /^Resume New/ })).toBeOnTheScreen();
  });

  test("UI-N08 R-CMP-RESUME: tapping the card opens tracking of the session's own version, even when home lists a newer clone", async () => {
    const { plan } = await inProgress();
    const clone = await modifyPlan(plan, planInput({ exercises: [ex("Bench", { sets: 2 })] }));
    await renderApp("/");
    expect(clone).not.toBe(plan);
    await pressButton(/^Resume Push/);
    expect(screen).toHavePathname(`/workouts/tracking/${plan}`);
    expect(screen.getAllByLabelText("Start rest timer")).toHaveLength(1);
  });

  test("UI-N09 SG-15 R-CMP-RESUME: 'Started today at' turns into 'Started 29 Oct' after midnight once the tabs refocus", async () => {
    await inProgress();
    await renderApp("/");
    expect(screen.getByText("Push · Started today at 14:32")).toBeOnTheScreen();
    at("2026-10-30T00:01:00.000Z");
    await settle();
    expect(screen.getByText("Push · Started today at 14:32")).toBeOnTheScreen();

    await pressButton("Create plan");
    await goBack();
    expect(screen.getByText("Push · Started 29 Oct, 14:32")).toBeOnTheScreen();
  });
});

describe("Edit from the Resume card", () => {
  test.each([
    ["Workouts", WORKOUTS_TAB, "/workouts"],
    ["Progress", PROGRESS_TAB, "/progress"],
  ])("UI-N10 R-HOME-7 R-PROG-2b: from %s, hold → Edit opens the session in progress over the tabs; after a start edit, Back shows the new start on the card", async (_tab, tab, home) => {
    const { session } = await inProgress();
    at("2026-10-29T15:00:00.000Z");
    await renderApp("/");
    await pressButton(tab);
    await fireEvent(resumeCard()!, "longPress");
    await expectDialog("In progress: Push");
    await pressDialogButton("Edit");
    await settle();
    expect(screen).toHavePathname(`/progress/session/${session}`);
    expect(resumeCard()).not.toBeOnTheScreen();
    expect(screen.getByText(/· 14:32 · In progress$/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText("Edit"));
    await pickDateTime("Started", new Date("2026-10-29T14:10:00.000Z"));
    await fireEvent.press(screen.getByLabelText("Save"));
    expect(screen.getByText(/· 14:10 · In progress$/)).toBeOnTheScreen();

    await goBack();
    expect(screen).toHavePathname(home);
    expect(screen.getByRole("button", { name: /^Resume Push, Started today at 14:10/ })).toBeOnTheScreen();
    if (home === "/progress") expect(screen.queryByLabelText("Thursday 29 October")).not.toBeOnTheScreen();
  });
});
