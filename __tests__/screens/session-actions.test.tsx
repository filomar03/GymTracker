import { fireEvent, screen } from "@testing-library/react-native";

import { Accent, Colors } from "@/constants/theme";
import { getSessionReplay } from "@/services/tracking";
import { createPlan } from "@/services/workout";

import { sql } from "../../test/db";
import { ex, planInput, trackSession } from "../../test/factories";
import { expectDialog, findHosts, pressDialogButton, renderApp, settle } from "../../test/render";
import { at } from "../../test/time";

async function openSession() {
  const plan = await createPlan(planInput({ title: "Push", exercises: [ex("Bench", { sets: 1 })] }));
  const session = await trackSession(plan, { at: "2026-10-21T10:00:00.000Z", sets: [[{ reps: 8, weight: 60 }]] });
  at("2026-10-30T12:00:00.000Z");
  await renderApp(`/progress/session/${session}`);
  return session;
}

const button = (name: string) => screen.getByRole("button", { name });

describe("the session's app-bar actions", () => {
  test("UI-SD20 R-SESS-5: the tappable title is in the accent colour", async () => {
    await openSession();
    expect(screen.getByRole("link")).toBeOnTheScreen();
    expect(screen.getByText("Push")).toHaveStyle({ color: Accent });
  });

  test("UI-SD21 R-SESS-4: Edit and Delete are app-bar icon buttons; Save and Cancel are not there yet", async () => {
    await openSession();
    expect(button("Edit")).toBeOnTheScreen();
    expect(button("Delete")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  test("UI-SD21 R-SESS-6: Delete sits left of Edit, in the destructive colour", async () => {
    await openSession();
    const labels = screen.getAllByLabelText(/^(Delete|Edit)$/).map((node) => node.props.accessibilityLabel);
    expect(labels).toEqual(["Delete", "Edit"]);
    expect(findHosts((props) => props.tintColor === Colors.light.destructive)).toHaveLength(1);
  });

  test("UI-SD21 R-SESS-4: Edit swaps them for Save and Cancel, and Cancel brings them back", async () => {
    await openSession();
    await fireEvent.press(button("Edit"));
    expect(button("Save")).toBeOnTheScreen();
    expect(button("Cancel")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    await fireEvent.press(button("Cancel"));
    expect(button("Edit")).toBeOnTheScreen();
    expect(button("Delete")).toBeOnTheScreen();
  });

  test("UI-SD21 R-SESS-4: Save writes the edited reps and leaves edit mode", async () => {
    const session = await openSession();
    await fireEvent.press(button("Edit"));
    await fireEvent.changeText(screen.getByLabelText("Reps for set 1 of Bench"), "10");
    await fireEvent.press(button("Save"));
    await settle();
    expect(getSessionReplay(session)?.exercises[0].sets[0].reps).toBe(10);
    expect(button("Edit")).toBeOnTheScreen();
  });

  test("UI-SD21 R-SESS-6: Delete asks to confirm, then removes the session", async () => {
    await openSession();
    await fireEvent.press(button("Delete"));
    await expectDialog("Delete this session?");
    await pressDialogButton("Delete");
    await settle();
    expect(sql("SELECT id FROM Session")).toEqual([]);
  });

  test("UI-SD22 R-SESS-4: the Graphs tab shows no Edit or Delete", async () => {
    await openSession();
    await fireEvent.press(screen.getByRole("tab", { name: "Graphs" }));
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  });
});
