import { screen } from "@testing-library/react-native";

import { createPlan } from "@/services/workout";

import { planInput, trackSession } from "../../test/factories";
import { pressButton, renderApp } from "../../test/render";
import { at } from "../../test/time";

const DAY = "2026-10-21";

describe("the day screen's card labels", () => {
  test("UI-DY10 R-DAY-2: each card reads 'Started at HH:MM' and 'Duration N min'", async () => {
    await trackSession(await createPlan(planInput({ title: "Morning" })), { at: `${DAY}T08:15:00.000Z`, end: `${DAY}T08:45:00.000Z` });
    await trackSession(await createPlan(planInput({ title: "Evening" })), { at: `${DAY}T18:30:00.000Z`, end: `${DAY}T19:30:00.000Z` });
    at("2026-10-21T20:00:00.000Z");
    await renderApp("/progress");
    await pressButton("Wednesday 21 October");
    expect(screen.getByText("Started at 08:15")).toBeOnTheScreen();
    expect(screen.getByText("Duration 30 min")).toBeOnTheScreen();
    expect(screen.getByText("Started at 18:30")).toBeOnTheScreen();
    expect(screen.getByText("Duration 60 min")).toBeOnTheScreen();
  });
});
