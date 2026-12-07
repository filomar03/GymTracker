import { act, fireEvent, screen } from "@testing-library/react-native";

import { RESET_HOLD_MS, RestTimer, type RestTimerProps, type RestTimerStatus } from "@/components/rest-timer";

import { pulses } from "../../test/mocks/haptics";
import { abandonHold, findHosts, hold, holdTag, renderWithDialogs as render, startHold } from "../../test/render";

const RED = "#e5484d";

/** The iOS names of the symbols on screen. */
function symbols(): string[] {
  return findHosts((hostProps) => typeof hostProps.name === "object" && hostProps.name !== null).map(
    (host) => (host.props.name as { ios: string }).ios,
  );
}

/** The colours of the round badges on screen (rounded, with a `minWidth`). */
function badgeColours(): unknown[] {
  return findHosts((hostProps) => [hostProps.style].flat(Infinity).some((style) => style && style.minWidth !== undefined && style.borderRadius !== undefined))
    .map((host) => Object.assign({}, ...[host.props.style].flat(Infinity).filter(Boolean)).backgroundColor);
}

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

  test("C-T06 R-CMP-TIMER: a ringing timer shows a red hourglass badge labelled 'Stop alarm' that calls onStop, with no stop icon", async () => {
    const onStop = jest.fn();
    await render(<RestTimer totalSecs={60} status="ringing" remainingMs={0} canAct onStart={() => {}} onSkip={() => {}} onStop={onStop} />);
    const badge = screen.getByRole("button", { name: "Stop alarm" });
    expect(symbols()).toContain("hourglass");
    expect(symbols()).not.toContain("stop.fill");
    expect(badgeColours()).toEqual([RED]);
    await fireEvent.press(badge);
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Stop")).toBeNull();
  });

  test("C-T06: an idle timer shows the skip and start icon buttons and no badge", async () => {
    await renderTimer("idle");
    expect(screen.getByLabelText("Skip rest timer")).toBeOnTheScreen();
    expect(screen.getByLabelText("Start rest timer")).toBeOnTheScreen();
    for (const label of ["Resting", "Done", "Skipped"]) expect(screen.queryByLabelText(label)).toBeNull();
  });

  test("C-T07 R-TRK-9 R-TRK-8: holding the running badge calls onReset as soon as the hold is recognised, a tap before the final countdown does not, and finished badges without onUndo have no hold", async () => {
    const onReset = jest.fn();
    const onEndEarly = jest.fn();
    const props = { totalSecs: 60, remainingMs: 30_000, canAct: true, onStart: () => {}, onSkip: () => {}, onStop: () => {}, onReset, onEndEarly };
    const { rerender } = await render(<RestTimer {...props} status="running" />);
    const badge = screen.getByRole("button", { name: "Resting" });
    expect(badge.props.accessibilityHint).toBe("Hold to reset the rest timer");
    // The hold time, half a second.
    expect(RESET_HOLD_MS).toBe(500);
    await fireEvent.press(badge);
    expect(onReset).not.toHaveBeenCalled();
    expect(onEndEarly).not.toHaveBeenCalled();
    // The hold acts when recognised, with the finger still down; lifting adds nothing.
    const { lift } = await startHold(badge);
    expect(onReset).toHaveBeenCalledTimes(1);
    await lift();
    expect(onReset).toHaveBeenCalledTimes(1);
    // A finger that moves away before the hold time does nothing.
    await abandonHold(badge);
    expect(onReset).toHaveBeenCalledTimes(1);
    await fireEvent(badge, "accessibilityAction", { nativeEvent: { actionName: "longpress" } });
    expect(onReset).toHaveBeenCalledTimes(2);

    for (const status of ["done", "skipped"] as const) {
      await rerender(<RestTimer {...props} status={status} />);
      expect(screen.queryByRole("button", { name: /Resting|Done|Skipped/ })).toBeNull();
    }
  });

  test("C-T08 R-TRK-8 R-TRK-9: with onUndo, holding a done or skipped badge (when recognised) or its 'Remove set' action calls it, and a tap does not", async () => {
    for (const [status, label] of [
      ["done", "Done"],
      ["skipped", "Skipped"],
    ] as const) {
      const onUndo = jest.fn();
      const view = await render(
        <RestTimer totalSecs={60} status={status} remainingMs={0} canAct onStart={() => {}} onSkip={() => {}} onStop={() => {}} onUndo={onUndo} />,
      );
      const badge = screen.getByRole("button", { name: label });
      expect(badge.props.accessibilityHint).toBe("Hold to remove the set");
      expect(badge.props.accessibilityActions).toEqual([{ name: "longpress", label: "Remove set" }]);
      await fireEvent.press(badge);
      expect(onUndo).not.toHaveBeenCalled();
      const { lift } = await startHold(badge);
      expect(onUndo).toHaveBeenCalledTimes(1);
      await lift();
      expect(onUndo).toHaveBeenCalledTimes(1);
      await fireEvent(badge, "accessibilityAction", { nativeEvent: { actionName: "longpress" } });
      expect(onUndo).toHaveBeenCalledTimes(2);
      await view.unmount();
    }
  });

  test("C-T09 R-TRK-8: in the final countdown a tap or the 'End rest' action calls onEndEarly; before it they don't, and the hold still resets", async () => {
    const onReset = jest.fn();
    const onEndEarly = jest.fn();
    const props = { totalSecs: 60, canAct: true, onStart: () => {}, onSkip: () => {}, onStop: () => {}, onReset, onEndEarly };
    const { rerender } = await render(<RestTimer {...props} status="running" remainingMs={10_001} />);
    let badge = screen.getByRole("button", { name: "Resting" });
    expect(badge.props.accessibilityActions).toEqual([{ name: "longpress", label: "Reset rest timer" }]);
    await fireEvent.press(badge);
    await fireEvent(badge, "accessibilityAction", { nativeEvent: { actionName: "activate" } });
    expect(onEndEarly).not.toHaveBeenCalled();

    await rerender(<RestTimer {...props} status="running" remainingMs={8_000} />);
    badge = screen.getByRole("button", { name: "Resting" });
    expect(badge.props.accessibilityHint).toBe("Tap to end the rest, hold to reset");
    expect(badge.props.accessibilityActions).toEqual([
      { name: "longpress", label: "Reset rest timer" },
      { name: "activate", label: "End rest" },
    ]);
    await fireEvent.press(badge);
    expect(onEndEarly).toHaveBeenCalledTimes(1);
    await fireEvent(badge, "accessibilityAction", { nativeEvent: { actionName: "activate" } });
    expect(onEndEarly).toHaveBeenCalledTimes(2);
    await hold(badge);
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(onEndEarly).toHaveBeenCalledTimes(2);
  });

  test("C-T09 R-TRK-8: a 10 s rest is all final countdown, from its start", async () => {
    const onEndEarly = jest.fn();
    await render(
      <RestTimer totalSecs={10} status="running" remainingMs={10_000} canAct onStart={() => {}} onSkip={() => {}} onStop={() => {}} onEndEarly={onEndEarly} />,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Resting" }));
    expect(onEndEarly).toHaveBeenCalledTimes(1);
  });

  test("C-T11 R-TRK-8 R-CMP-TIMER: with onSkipZero, holding Skip (when recognised) or its 'Skip set with 0 reps' action calls it, a tap calls only onSkip, and a disabled Skip calls neither", async () => {
    const onSkip = jest.fn();
    const onSkipZero = jest.fn();
    const props: RestTimerProps = { totalSecs: 60, remainingMs: 0, canAct: true, onStart: () => {}, onSkip, onSkipZero, onStop: () => {}, status: "idle" };
    const { rerender } = await render(<RestTimer {...props} />);
    const skip = screen.getByRole("button", { name: "Skip rest timer" });
    expect(skip.props.accessibilityHint).toBe("Hold to skip the set with 0 reps");
    expect(skip.props.accessibilityActions).toEqual([{ name: "longpress", label: "Skip set with 0 reps" }]);

    const { lift } = await startHold(skip);
    expect(onSkipZero).toHaveBeenCalledTimes(1);
    await lift();
    expect(onSkipZero).toHaveBeenCalledTimes(1);
    expect(onSkip).not.toHaveBeenCalled();
    await fireEvent.press(skip);
    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(onSkipZero).toHaveBeenCalledTimes(1);
    await fireEvent(skip, "accessibilityAction", { nativeEvent: { actionName: "longpress" } });
    expect(onSkipZero).toHaveBeenCalledTimes(2);

    await rerender(<RestTimer {...props} canAct={false} />);
    const disabled = screen.getByRole("button", { name: "Skip rest timer" });
    await hold(disabled);
    await fireEvent.press(disabled);
    await fireEvent(disabled, "accessibilityAction", { nativeEvent: { actionName: "longpress" } });
    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(onSkipZero).toHaveBeenCalledTimes(2);
  });

  test("C-T13 R-TRK-8 R-TRK-9 R-CMP-TIMER: a hold pulses once and acts at once when recognised; a tap or a hold abandoned before the hold time neither pulses nor acts; lifting adds nothing", async () => {
    const onReset = jest.fn();
    const onSkipZero = jest.fn();
    const onUndo = jest.fn();
    const base = { totalSecs: 60, canAct: true, onStart: () => {}, onSkip: () => {}, onStop: () => {} };
    const holds: [RestTimerProps, string, jest.Mock][] = [
      [{ ...base, status: "running", remainingMs: 30_000, onReset }, "Resting", onReset],
      [{ ...base, status: "idle", remainingMs: 0, onSkipZero }, "Skip rest timer", onSkipZero],
      [{ ...base, status: "skipped", remainingMs: 0, onUndo }, "Skipped", onUndo],
    ];
    let expected = 0;
    for (const [props, name, handler] of holds) {
      const view = await render(<RestTimer {...props} />);
      const control = screen.getByRole("button", { name });
      // A tap, then a finger that moves away before the hold time.
      await fireEvent.press(control);
      await abandonHold(control);
      expect(pulses()).toBe(expected);
      expect(handler).not.toHaveBeenCalled();
      const { lift } = await startHold(control);
      expected += 1;
      expect(pulses()).toBe(expected);
      expect(handler).toHaveBeenCalledTimes(1);
      await lift();
      expect(handler).toHaveBeenCalledTimes(1);
      expect(pulses()).toBe(expected);
      await view.unmount();
    }
  });

  test("C-T14 R-CMP-TIMER: the hourglass badge keeps its hold detector from running to ringing, the hold off once ringing", async () => {
    const onReset = jest.fn();
    const props = { totalSecs: 60, remainingMs: 30_000, canAct: true, onStart: () => {}, onSkip: () => {}, onStop: () => {}, onReset };
    const { rerender } = await render(<RestTimer {...props} status="running" />);
    const tag = holdTag(screen.getByRole("button", { name: "Resting" }));
    expect(tag).not.toBeNull();
    await rerender(<RestTimer {...props} status="ringing" remainingMs={0} />);
    const ringing = screen.getByRole("button", { name: "Stop alarm" });
    expect(holdTag(ringing)).toBe(tag);
    await hold(ringing);
    expect(onReset).not.toHaveBeenCalled();
    expect(pulses()).toBe(0);
  });

  test("C-T11 R-CMP-TIMER: without onSkipZero, Skip has no hold, hint or action", async () => {
    await renderTimer("idle");
    const skip = screen.getByRole("button", { name: "Skip rest timer" });
    expect(skip.props.accessibilityHint).toBeUndefined();
    expect(skip.props.accessibilityActions).toBeUndefined();
  });

  describe("wind-down", () => {
    const Reanimated = jest.requireMock("react-native-reanimated");
    let ends: ((finished: boolean) => void)[];

    beforeEach(() => {
      ends = [];
      // Hold back the end of every timing that reports it, as a real animation would.
      jest.spyOn(Reanimated, "withTiming").mockImplementation((...args: unknown[]) => {
        const [toValue, , callback] = args as [number, unknown, ((finished: boolean) => void) | undefined];
        if (callback) ends.push(callback);
        return toValue;
      });
    });

    afterEach(() => jest.restoreAllMocks());

    test("C-T10 R-CMP-TIMER R-TRK-11: after a stop the red hourglass stays, unpressable, until its half turn ends, then the done check shows and onSettled runs once", async () => {
      const onStop = jest.fn();
      const onSettled = jest.fn();
      const props: RestTimerProps = { totalSecs: 60, remainingMs: 0, canAct: true, onStart: () => {}, onSkip: () => {}, onStop, onSettled, status: "ringing" };
      const { rerender } = await render(<RestTimer {...props} />);
      const tag = holdTag(screen.getByRole("button", { name: "Stop alarm" }));
      await rerender(<RestTimer {...props} status="done" />);

      // Winding down: still the red hourglass, the same element, now inert.
      expect(holdTag(screen.getByLabelText("Done"))).toBe(tag);
      expect(symbols()).toContain("hourglass");
      expect(symbols()).not.toContain("checkmark");
      expect(badgeColours()).toEqual([RED]);
      expect(screen.queryByRole("button", { name: "Stop alarm" })).toBeNull();
      await fireEvent.press(screen.getByLabelText("Done"));
      expect(onStop).not.toHaveBeenCalled();
      expect(onSettled).not.toHaveBeenCalled();

      expect(ends).toHaveLength(1);
      await act(async () => ends[0](true));
      expect(onSettled).toHaveBeenCalledTimes(1);
      expect(symbols()).not.toContain("hourglass");
      expect(symbols()).toContain("checkmark");
      expect(screen.getByLabelText("Done")).toBeOnTheScreen();
    });

    test("C-T10 R-CMP-TIMER: a timer done without ringing (ended early, or away) shows the done check at once", async () => {
      const onSettled = jest.fn();
      const props: RestTimerProps = { totalSecs: 60, remainingMs: 5_000, canAct: true, onStart: () => {}, onSkip: () => {}, onStop: () => {}, onSettled, status: "running" };
      const { rerender } = await render(<RestTimer {...props} />);
      await rerender(<RestTimer {...props} status="done" />);
      expect(symbols()).not.toContain("hourglass");
      expect(symbols()).toContain("checkmark");
      expect(onSettled).not.toHaveBeenCalled();
    });
  });
});
