import { fireEvent, render, screen } from "@testing-library/react-native";

import { RestTimer, type RestTimerProps } from "@/components/rest-timer";

import { findHosts } from "../../test/render";

const RED = "#e5484d";
const GREEN = "#30a46c";

function props(overrides: Partial<RestTimerProps> = {}): RestTimerProps {
  return {
    totalSecs: 90,
    status: "idle",
    remainingMs: 0,
    canAct: true,
    onStart: jest.fn(),
    onSkip: jest.fn(),
    onStop: jest.fn(),
    ...overrides,
  };
}

/** The bar's fill: the only host styled to the track's full height. */
function fill(): Record<string, unknown> {
  const hosts = findHosts((hostProps) => {
    const flat = [hostProps.style].flat(Infinity);
    return flat.some((style) => style && style.height === "100%");
  });
  return Object.assign({}, ...[hosts[0].props.style].flat(Infinity).filter(Boolean));
}

describe("RestTimer", () => {
  test("C-T01 R-TRK-9: idle offers enabled Skip and Rest when it can act, with the full m:ss and an empty bar", async () => {
    const onStart = jest.fn();
    const onSkip = jest.fn();
    await render(<RestTimer {...props({ onStart, onSkip })} />);
    expect(screen.getByText("1:30")).toBeOnTheScreen();
    expect(fill().width).toBe("0%");
    await fireEvent.press(screen.getByLabelText("Start rest timer"));
    await fireEvent.press(screen.getByLabelText("Skip rest timer"));
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  test("C-T01 R-TRK-8: idle disables Skip and Rest when it cannot act", async () => {
    const onStart = jest.fn();
    const onSkip = jest.fn();
    await render(<RestTimer {...props({ canAct: false, onStart, onSkip })} />);
    const start = screen.getByLabelText("Start rest timer");
    const skip = screen.getByLabelText("Skip rest timer");
    expect(start).toBeDisabled();
    expect(skip).toBeDisabled();
    await fireEvent.press(start);
    await fireEvent.press(skip);
    expect(onStart).not.toHaveBeenCalled();
    expect(onSkip).not.toHaveBeenCalled();
  });

  test.each([
    [61_000, "1:01"],
    [200, "0:01"],
    [60_000, "1:00"],
    [59_001, "1:00"],
  ])("C-T02 R-TRK-9: running with %d ms left shows %s", async (remainingMs, clock) => {
    await render(<RestTimer {...props({ status: "running", remainingMs })} />);
    expect(screen.getByLabelText("Resting")).toBeOnTheScreen();
    expect(screen.getByText(clock)).toBeOnTheScreen();
    expect(screen.queryByLabelText("Start rest timer")).not.toBeOnTheScreen();
  });

  test("C-T03 R-TRK-9: ringing shows the 'Stop alarm' badge, which calls onStop, with a full red bar", async () => {
    const onStop = jest.fn();
    await render(<RestTimer {...props({ status: "ringing", onStop })} />);
    expect(fill()).toMatchObject({ width: "100%", backgroundColor: RED });
    await fireEvent.press(screen.getByLabelText("Stop alarm"));
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(screen.getByText("0:00")).toBeOnTheScreen();
  });

  test.each([
    ["done", "Done"],
    ["skipped", "Skipped"],
  ] as const)("C-T04 R-TRK-9: %s shows %s with a full green bar", async (status, label) => {
    await render(<RestTimer {...props({ status })} />);
    expect(screen.getByLabelText(label)).toBeOnTheScreen();
    expect(fill()).toMatchObject({ width: "100%", backgroundColor: GREEN });
    expect(screen.queryByLabelText("Stop alarm")).not.toBeOnTheScreen();
  });

  test.failing("C-T12 KB-17 R-TRK-9: a running bar is filled to the wall-clock time elapsed, from endsAt, whatever remainingMs the label shows", async () => {
    const now = Date.now();
    jest.spyOn(Date, "now").mockReturnValue(now);
    try {
      // Half of a 90 s rest gone by the clock, while the label's tick lags.
      await render(<RestTimer {...props({ status: "running", remainingMs: 80_000, ...({ endsAt: now + 45_000 } as object) })} />);
      expect(fill().width).toBe("50%");
    } finally {
      jest.restoreAllMocks();
    }
  });

  test("C-T05 R-CMP-TIMER: rest 0 shows 0:00", async () => {
    await render(<RestTimer {...props({ totalSecs: 0 })} />);
    expect(screen.getByText("0:00")).toBeOnTheScreen();
  });

  test("C-T05 R-CMP-TIMER: rest 3600 shows 60:00", async () => {
    await render(<RestTimer {...props({ totalSecs: 3600 })} />);
    expect(screen.getByText("60:00")).toBeOnTheScreen();
  });

  test("C-T05 R-CMP-TIMER: the clock is never negative", async () => {
    await render(<RestTimer {...props({ status: "running", remainingMs: -5000 })} />);
    expect(screen.getByText("0:00")).toBeOnTheScreen();
  });

  test("C-T05 R-CMP-TIMER: the clock never shows more than the rest", async () => {
    await render(<RestTimer {...props({ status: "running", remainingMs: 999_000 })} />);
    expect(screen.getByText("1:30")).toBeOnTheScreen();
  });
});
