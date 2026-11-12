import { fireEvent, render, screen } from "@testing-library/react-native";

import { RESET_HOLD_MS, RestTimer, type RestTimerStatus } from "@/components/rest-timer";

const renderTimer = (status: RestTimerStatus) =>
  render(
    <RestTimer totalSecs={60} status={status} remainingMs={30_000} canAct onStart={() => {}} onSkip={() => {}} onStop={() => {}} />,
  );

describe("RestTimer status badge", () => {
  test.each([
    ["running", "Resting"],
    ["done", "Done"],
    ["skipped", "Skipped"],
  ] as const)("C-T06: a %s timer shows an icon badge labelled %s, not text", async (status, label) => {
    await renderTimer(status);
    expect(screen.getByLabelText(label)).toBeOnTheScreen();
    expect(screen.queryByText(label)).toBeNull();
  });

  test("C-T06: a ringing timer shows a stop icon button labelled 'Stop alarm' that calls onStop", async () => {
    const onStop = jest.fn();
    await render(<RestTimer totalSecs={60} status="ringing" remainingMs={0} canAct onStart={() => {}} onSkip={() => {}} onStop={onStop} />);
    await fireEvent.press(screen.getByRole("button", { name: "Stop alarm" }));
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Stop")).toBeNull();
  });

  test("C-T06: an idle timer shows the skip and start icon buttons and no badge", async () => {
    await renderTimer("idle");
    expect(screen.getByLabelText("Skip rest timer")).toBeOnTheScreen();
    expect(screen.getByLabelText("Start rest timer")).toBeOnTheScreen();
    for (const label of ["Resting", "Done", "Skipped"]) expect(screen.queryByLabelText(label)).toBeNull();
  });

  test("C-T07 R-TRK-9 R-TRK-8: holding the running badge calls onReset, a tap does not, and finished badges have no hold", async () => {
    const onReset = jest.fn();
    const props = { totalSecs: 60, remainingMs: 30_000, canAct: true, onStart: () => {}, onSkip: () => {}, onStop: () => {}, onReset };
    const { rerender } = await render(<RestTimer {...props} status="running" />);
    const badge = screen.getByRole("button", { name: "Resting" });
    expect(badge.props.accessibilityHint).toBe("Hold to reset the rest timer");
    // The Pressable's hold delay, one second.
    expect(RESET_HOLD_MS).toBe(1000);
    await fireEvent.press(badge);
    expect(onReset).not.toHaveBeenCalled();
    await fireEvent(badge, "longPress");
    expect(onReset).toHaveBeenCalledTimes(1);
    await fireEvent(badge, "accessibilityAction", { nativeEvent: { actionName: "longpress" } });
    expect(onReset).toHaveBeenCalledTimes(2);

    for (const status of ["done", "skipped"] as const) {
      await rerender(<RestTimer {...props} status={status} />);
      expect(screen.queryByRole("button", { name: /Resting|Done|Skipped/ })).toBeNull();
    }
  });
});
