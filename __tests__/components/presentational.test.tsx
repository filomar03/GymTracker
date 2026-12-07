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

  test("C-M11 R-HOME-2 R-PLAN-COLOR: with markColor the card shows a 16 dp circle of that colour 24 dp from the right edge, hidden from screen readers, the title keeping 8 dp clear of it; without it, none", async () => {
    const props = { title: "Push", details: ["Never tracked"], onPress: jest.fn(), onLongPress: jest.fn() };
    const { rerender } = await render(<SummaryCard {...props} markColor="#2b9a66" />);
    // Hidden from accessibility, so only a query that includes hidden elements finds it.
    expect(screen.queryByTestId("summary-card-mark")).toBeNull();
    const mark = screen.getByTestId("summary-card-mark", { includeHiddenElements: true });
    expect(mark).toHaveStyle({ backgroundColor: "#2b9a66", width: 16, height: 16, right: 24 });
    // The title's right padding covers the mark (16), its inset beyond the card padding (24 - 16) and 8 dp of clearance.
    expect(screen.getByText("Push")).toHaveStyle({ paddingRight: 16 + (24 - 16) + 8 });
    expect(mark.props.accessible).toBe(false);
    expect(mark.props.importantForAccessibility).toBe("no-hide-descendants");
    expect(mark.props.accessibilityElementsHidden).toBe(true);
    expect(screen.getByRole("button")).toHaveAccessibleName("Push Never tracked");
    await rerender(<SummaryCard {...props} />);
    expect(screen.queryByTestId("summary-card-mark", { includeHiddenElements: true })).toBeNull();
    expect(screen.getByText("Push")).not.toHaveStyle({ paddingRight: 32 });
    expect(screen.getByRole("button")).toHaveAccessibleName("Push Never tracked");
  });

  test("C-M05 R-VIEW-1: ExerciseBlock shows '3 sets · 8 reps · RIR 2 · rest 90 s', and tips only when present", async () => {
    const view = await render(<ExerciseBlock exercise={{ name: "Bench", tips: "Elbows in", sliderStep: 0.5, sets: 3, reps: 8, restSecs: 90, rir: 2 }} />);
    expect(screen.getByText("Bench")).toBeOnTheScreen();
    expect(screen.getByText("Elbows in")).toBeOnTheScreen();
    expect(screen.getByText("3 sets · 8 reps · RIR 2 · rest 90 s")).toBeOnTheScreen();
    await view.rerender(<ExerciseBlock exercise={{ name: "Bench", tips: null, sliderStep: 0.5, sets: 3, reps: 8, restSecs: 90, rir: 2 }} />);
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
