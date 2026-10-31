import { fireEvent, render, screen } from "@testing-library/react-native";

import { ResumeCard, ResumeFooter } from "@/components/resume-card";

import { at } from "../../test/time";

describe("Resume card", () => {
  test("C-M04 R-CMP-RESUME: it shows Resume and the plan title with the start, and delegates press and long-press", async () => {
    const onPress = jest.fn();
    const onLongPress = jest.fn();
    await render(<ResumeCard planTitle="Push" startedLabel="Started today at 14:32" onPress={onPress} onLongPress={onLongPress} />);
    expect(screen.getByText("Resume")).toBeOnTheScreen();
    expect(screen.getByText("Push · Started today at 14:32")).toBeOnTheScreen();
    const card = screen.getByRole("button", { name: "Resume Push, Started today at 14:32" });
    await fireEvent.press(card);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onLongPress).not.toHaveBeenCalled();
    await fireEvent(card, "longPress");
    expect(onLongPress).toHaveBeenCalledTimes(1);
  });

  test("C-M04 R-CMP-RESUME: ResumeFooter renders nothing without a session", async () => {
    await render(<ResumeFooter session={null} onChanged={jest.fn()} />);
    expect(screen.queryByText("Resume")).not.toBeOnTheScreen();
  });

  test("C-M04 R-CMP-RESUME: ResumeFooter shows the session's title and start", async () => {
    at("2026-10-21T15:00:00.000Z");
    await render(
      <ResumeFooter
        session={{ id: 1, planId: 1, planTitle: "Push", startedAt: "2026-10-21T14:32:00.000Z" }}
        onChanged={jest.fn()}
      />,
    );
    expect(screen.getByText("Push · Started today at 14:32")).toBeOnTheScreen();
  });
});
