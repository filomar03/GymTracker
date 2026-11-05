import { fireEvent, render, screen } from "@testing-library/react-native";

import { CenteredMessage } from "@/components/centered-message";
import { CloseButton } from "@/components/close-button";
import { ExerciseBlock } from "@/components/exercise-block";
import { PrimaryButton } from "@/components/primary-button";
import { SummaryCard } from "@/components/summary-card";
import { TopTabBar } from "@/components/top-tab-bar";

describe("small shared pieces", () => {
  test("C-M05 R-HOME-2: SummaryCard shows its title and details, and fires press and long-press", async () => {
    const onPress = jest.fn();
    const onLongPress = jest.fn();
    await render(<SummaryCard title="Push" details={["Never tracked", "No duration estimate"]} onPress={onPress} onLongPress={onLongPress} />);
    expect(screen.getByText("Push")).toBeOnTheScreen();
    expect(screen.getByText("Never tracked")).toBeOnTheScreen();
    expect(screen.getByText("No duration estimate")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button"));
    await fireEvent(screen.getByRole("button"), "longPress");
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onLongPress).toHaveBeenCalledTimes(1);
  });

  test("C-M05 R-VIEW-1: ExerciseBlock shows '3 sets · 8 reps · rest 90 s', and tips only when present", async () => {
    const view = await render(<ExerciseBlock exercise={{ name: "Bench", tips: "Elbows in", sliderStep: 0.5, sets: 3, reps: 8, restSecs: 90 }} />);
    expect(screen.getByText("Bench")).toBeOnTheScreen();
    expect(screen.getByText("Elbows in")).toBeOnTheScreen();
    expect(screen.getByText("3 sets · 8 reps · rest 90 s")).toBeOnTheScreen();
    await view.rerender(<ExerciseBlock exercise={{ name: "Bench", tips: null, sliderStep: 0.5, sets: 3, reps: 8, restSecs: 90 }} />);
    expect(screen.queryByText("Elbows in")).not.toBeOnTheScreen();
  });

  test("C-M05 R-SESS-1: TopTabBar marks the selected tab and reports presses", async () => {
    const onSelect = jest.fn();
    const tabs = [
      { key: "replay" as const, label: "Replay" },
      { key: "graphs" as const, label: "Graphs" },
    ];
    await render(<TopTabBar tabs={tabs} selected="replay" onSelect={onSelect} />);
    expect(screen.getByRole("tab", { name: "Replay" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "Graphs" })).not.toBeSelected();
    await fireEvent.press(screen.getByRole("tab", { name: "Graphs" }));
    expect(onSelect).toHaveBeenCalledWith("graphs");
  });

  test("C-M05 R-VIEW-2: CenteredMessage shows its text", async () => {
    await render(<CenteredMessage text="Plan not found" />);
    expect(screen.getByText("Plan not found")).toBeOnTheScreen();
  });

  test("C-M05: PrimaryButton shows its label and fires", async () => {
    const onPress = jest.fn();
    await render(<PrimaryButton label="Save" onPress={onPress} />);
    await fireEvent.press(screen.getByLabelText("Save"));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Save")).toBeOnTheScreen();
  });

  test("C-M05 R-VIEW-5: CloseButton fires", async () => {
    const onPress = jest.fn();
    await render(<CloseButton onPress={onPress} />);
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
