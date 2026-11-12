import { firstUnfinished, focusTarget, scrollOffsetFor } from "@/utils/tracking-scroll";
import type { TimerState } from "@/utils/tracking-timers";

const idle: TimerState = { status: "idle" };
const running: TimerState = { status: "running", endsAt: 0 };
const ringing: TimerState = { status: "ringing" };
const done: TimerState = { status: "done" };
const skipped: TimerState = { status: "skipped" };

describe("focusTarget", () => {
  test("U-36 R-TRK-16: a set that is not the exercise's last keeps its exercise", () => {
    expect(focusTarget([[done, idle, idle], [idle]], 0, 0)).toBe(0);
    expect(focusTarget([[done, done, idle], [idle]], 0, 1)).toBe(0);
  });

  test("U-36 R-TRK-16: the last set moves to the next exercise with an unconsumed timer, skipping finished ones", () => {
    expect(focusTarget([[done, done], [idle]], 0, 1)).toBe(1);
    expect(focusTarget([[done, skipped], [done], [ringing, done], [done, idle]], 0, 1)).toBe(3);
    // A running timer is not consumed.
    expect(focusTarget([[done], [running]], 0, 0)).toBe(1);
  });

  test("U-36 R-TRK-16: with no later unfinished exercise it stays on its own, never going back", () => {
    expect(focusTarget([[idle, idle], [done], [done, done]], 2, 1)).toBe(2);
    expect(focusTarget([[done]], 0, 0)).toBe(0);
  });
});

describe("firstUnfinished", () => {
  test("U-36 R-TRK-16: the first exercise with an unconsumed timer, or null when all are done", () => {
    expect(firstUnfinished([[idle], [idle]])).toBe(0);
    expect(firstUnfinished([[done, skipped], [ringing], [done, idle]])).toBe(2);
    expect(firstUnfinished([[done], [skipped]])).toBeNull();
    expect(firstUnfinished([])).toBeNull();
  });
});

describe("scrollOffsetFor", () => {
  const view = { offset: 100, height: 600 };

  test("U-37 R-TRK-16: a fully visible card, its edges included, needs no scroll", () => {
    expect(scrollOffsetFor({ y: 200, height: 300 }, view, 3000)).toBeNull();
    expect(scrollOffsetFor({ y: 100, height: 600 }, view, 3000)).toBeNull();
  });

  test("U-37 R-TRK-16: a card below or above the view, even partly, is centred", () => {
    // Centre 900 + 150 - 300.
    expect(scrollOffsetFor({ y: 900, height: 300 }, view, 3000)).toBe(750);
    expect(scrollOffsetFor({ y: 600, height: 300 }, view, 3000)).toBe(450);
    expect(scrollOffsetFor({ y: 50, height: 100 }, { offset: 400, height: 600 }, 3000)).toBe(0);
    expect(scrollOffsetFor({ y: 300, height: 200 }, { offset: 350, height: 600 }, 3000)).toBe(100);
  });

  test("U-37 R-TRK-16: a card taller than the view is aligned to its top", () => {
    expect(scrollOffsetFor({ y: 1000, height: 800 }, view, 3000)).toBe(1000);
  });

  test("U-37 R-TRK-16: the offset is clamped to the content, and short content gives 0", () => {
    expect(scrollOffsetFor({ y: 2800, height: 200 }, view, 3000)).toBe(2400);
    expect(scrollOffsetFor({ y: 0, height: 100 }, { offset: 50, height: 600 }, 500)).toBe(0);
  });
});
