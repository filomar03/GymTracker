import { act, fireEvent, screen } from "@testing-library/react-native";
import type { TestInstance } from "test-renderer";

import { KEYBOARD_GAP } from "@/components/keyboard-scroll-view";
import { Size, Spacing } from "@/constants/theme";
import { AFTER_TRANSITION_FALLBACK_MS } from "@/hooks/use-after-transition";
import { startSession } from "@/services/tracking";
import { createPlan } from "@/services/workout";

import { ex, planInput, trackSession } from "../../test/factories";
import { advance, endTransition, hold, renderApp } from "../../test/render";
import { at } from "../../test/time";

/**
 * The library's own Jest mock renders a plain ScrollView, whose ref has no
 * working scrollTo under Jest: this one keeps the props and records scrollTo.
 */
const mockScrollTo = jest.fn();
jest.mock("react-native-keyboard-controller", () => {
  const React = require("react");
  const { ScrollView } = require("react-native");
  const KeyboardAwareScrollView = React.forwardRef((props: object, ref: unknown) => {
    React.useImperativeHandle(ref, () => ({ scrollTo: mockScrollTo }));
    return React.createElement(ScrollView, props);
  });
  KeyboardAwareScrollView.displayName = "KeyboardAwareScrollView";
  return { ...require("react-native-keyboard-controller/jest"), KeyboardAwareScrollView };
});

const NOW = "2026-10-30T12:00:00.000Z";
const VIEW = 600;
const CONTENT = 2000;
/** Bench, Row, Squat: 400 tall each, below a 200 tall header. */
const CARDS = [200, 600, 1000].map((y) => ({ y, height: 400 }));

const skip = (index = 0) => fireEvent.press(screen.getAllByLabelText("Skip rest timer")[index]);

/** The keyboard-aware scroll view the screen renders (its host node), found from a card or a placeholder. */
function scrollView(): TestInstance {
  let node: TestInstance | null = (screen.queryByTestId("exercise-card-0") ?? screen.getByTestId("exercise-placeholder-0")).parent;
  while (node && !node.props.onScroll) node = node.parent;
  if (!node) throw new Error("No scroll view");
  return node;
}

/** Lays the screen out: the viewport, the content and the cards, then scrolls to `offset`. */
async function layOut(offset = 0) {
  const view = scrollView();
  await fireEvent(view, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 400, height: VIEW } } });
  await fireEvent(view, "contentSizeChange", 400, CONTENT);
  for (const [e, card] of CARDS.entries()) {
    const node = screen.queryByTestId(`exercise-card-${e}`);
    if (node) await fireEvent(node, "layout", { nativeEvent: { layout: { x: 0, width: 400, ...card } } });
  }
  await scrollTo(offset);
}

const scrollTo = (y: number) => fireEvent.scroll(scrollView(), { nativeEvent: { contentOffset: { x: 0, y } } });

/** Bench, Row and Squat with `sets` sets each, rest 60 s, on the tracking screen. */
async function tracking(sets = [1, 1, 1]) {
  at(NOW);
  const plan = await createPlan(
    planInput({
      title: "Push",
      exercises: ["Bench", "Row", "Squat"].map((name, i) => ex(name, { sets: sets[i], restSecs: 60 })),
    }),
  );
  const session = await startSession(plan);
  await renderApp(`/workouts/tracking/${plan}`);
  return { plan, session };
}

beforeEach(() => mockScrollTo.mockClear());

describe("following the exercise to work on", () => {
  test("UI-TT19 R-TRK-16: skipping a set of a card half off screen centres it", async () => {
    await tracking([2, 1, 1]);
    await layOut(500);
    await skip(0);
    // Bench: 200 + 400 / 2 - 600 / 2.
    expect(mockScrollTo).toHaveBeenCalledWith({ y: 100, animated: true });
  });

  test("UI-TT19 R-TRK-16: skipping a set of a fully visible card does not scroll", async () => {
    await tracking([2, 1, 1]);
    await layOut(0);
    await skip(0);
    expect(mockScrollTo).not.toHaveBeenCalled();
  });

  test("UI-TT19 R-TRK-16: an exercise's last set moves to the next unfinished exercise, skipping finished ones", async () => {
    await tracking();
    await layOut(0);
    // Row first: its last set, so Squat.
    await skip(1);
    expect(mockScrollTo).toHaveBeenLastCalledWith({ y: 900, animated: true });
    await scrollTo(0);
    mockScrollTo.mockClear();
    // Bench's last set: Row is finished, so Squat again.
    await skip(0);
    expect(mockScrollTo).toHaveBeenCalledWith({ y: 900, animated: true });
  });

  test("UI-TT19 R-TRK-16: the last exercise's last set never goes back to an earlier unfinished exercise", async () => {
    await tracking();
    await layOut(0);
    // Squat, while Bench and Row are open: Squat itself, not Bench.
    await skip(2);
    expect(mockScrollTo).toHaveBeenCalledTimes(1);
    expect(mockScrollTo).toHaveBeenCalledWith({ y: 900, animated: true });
  });

  test("UI-TT19 R-TRK-16 R-TRK-15: a ringing timer brings its own exercise into view, and stopping it moves to the next unfinished one", async () => {
    await tracking();
    await layOut(0);
    await fireEvent.press(screen.getAllByLabelText("Start rest timer")[0]);
    // Bench scrolled out of view while resting.
    await scrollTo(1400);
    await advance(60_000 + 250);
    expect(screen.getByLabelText("Stop alarm")).toBeOnTheScreen();
    // Bench: 200 + 200 - 300.
    expect(mockScrollTo).toHaveBeenCalledTimes(1);
    expect(mockScrollTo).toHaveBeenLastCalledWith({ y: 100, animated: true });
    await scrollTo(100);
    await fireEvent.press(screen.getByLabelText("Stop alarm"));
    // Bench's last set: Row, 600 + 200 - 300.
    expect(mockScrollTo).toHaveBeenCalledTimes(2);
    expect(mockScrollTo).toHaveBeenLastCalledWith({ y: 500, animated: true });
  });
});

describe("un-recording a finished set", () => {
  test("UI-TT22 R-TRK-16: un-recording keeps the card on its set and doesn't scroll", async () => {
    await tracking([2, 1, 1]);
    await layOut(0);
    await skip(0);
    await fireEvent.press(screen.getAllByLabelText("Previous set")[0]);
    mockScrollTo.mockClear();
    await hold(screen.getByRole("button", { name: "Skipped" }));
    expect(screen.getAllByText("Set 1 / 2")).toHaveLength(1);
    expect(mockScrollTo).not.toHaveBeenCalled();
  });
});

describe("a stopped alarm winds down first", () => {
  afterEach(() => jest.restoreAllMocks());

  test("UI-TT28 R-TRK-16 R-TRK-11: the next exercise is brought into view only once the stopped hourglass has wound down", async () => {
    await tracking();
    await layOut(0);
    await fireEvent.press(screen.getAllByLabelText("Start rest timer")[0]);
    await advance(60_000 + 250);
    await scrollTo(100);
    mockScrollTo.mockClear();
    // Hold animations' ends, as on a device.
    const ends: ((finished: boolean) => void)[] = [];
    jest.spyOn(jest.requireMock("react-native-reanimated"), "withTiming").mockImplementation((...args: unknown[]) => {
      const [toValue, , callback] = args as [number, unknown, ((finished: boolean) => void) | undefined];
      if (callback) ends.push(callback);
      return toValue;
    });
    await fireEvent.press(screen.getByLabelText("Stop alarm"));
    expect(mockScrollTo).not.toHaveBeenCalled();
    await act(async () => ends.splice(0).forEach((end) => end(true)));
    // Bench's last set: Row, 600 + 200 - 300.
    expect(mockScrollTo).toHaveBeenCalledTimes(1);
    expect(mockScrollTo).toHaveBeenLastCalledWith({ y: 500, animated: true });
  });
});

describe("moving on to the next exercise", () => {
  /** Row (3 sets) with set 1 skipped and its block left on set 3; the view back at the top. */
  async function rowLeftOnSet3() {
    await tracking([1, 3, 1]);
    await layOut(0);
    await skip(1);
    await fireEvent.press(screen.getAllByLabelText("Next set")[1]);
    expect(screen.getByText("Set 3 / 3")).toBeOnTheScreen();
    await scrollTo(0);
    mockScrollTo.mockClear();
  }

  test("UI-TT21 R-TRK-16: stopping Bench's last alarm opens Row on its first open set and brings it into view", async () => {
    await rowLeftOnSet3();
    await fireEvent.press(screen.getAllByLabelText("Start rest timer")[0]);
    await advance(60_000 + 250);
    await fireEvent.press(screen.getByLabelText("Stop alarm"));
    expect(screen.getByText("Set 2 / 3")).toBeOnTheScreen();
    expect(screen.queryByText("Set 3 / 3")).not.toBeOnTheScreen();
    // Row: 600 + 200 - 300.
    expect(mockScrollTo).toHaveBeenLastCalledWith({ y: 500, animated: true });
  });

  test("UI-TT21 R-TRK-16: skipping Bench's last set does the same", async () => {
    await rowLeftOnSet3();
    await skip(0);
    expect(screen.getByText("Set 2 / 3")).toBeOnTheScreen();
    expect(screen.queryByText("Set 3 / 3")).not.toBeOnTheScreen();
    expect(mockScrollTo).toHaveBeenLastCalledWith({ y: 500, animated: true });
  });
});

describe("opening the screen", () => {
  test("UI-TT20 R-TRK-16: resuming scrolls to the first exercise with an unconsumed timer", async () => {
    at(NOW);
    const plan = await createPlan(
      planInput({ title: "Push", exercises: ["Bench", "Row", "Squat"].map((name) => ex(name, { sets: 1 })) }),
    );
    await trackSession(plan, { at: NOW, end: null, sets: [[60], [40]] });
    await renderApp(`/workouts/tracking/${plan}`);
    // The request waits for the layout.
    expect(mockScrollTo).not.toHaveBeenCalled();
    await layOut(0);
    expect(mockScrollTo).toHaveBeenCalledTimes(1);
    expect(mockScrollTo).toHaveBeenCalledWith({ y: 900, animated: true });
  });

  test("UI-TT20 R-TRK-16: a fresh session with its first card visible does not scroll", async () => {
    await tracking();
    await layOut(0);
    expect(mockScrollTo).not.toHaveBeenCalled();
  });
});

describe("placeholders while the screen slides in", () => {
  const placeholders = () => screen.queryAllByTestId(/^exercise-placeholder-/);
  const cards = () => screen.queryAllByTestId(/^exercise-card-/);

  /** Push with Bench, Row and Squat, one set each, and `stored` weights for the first exercises. */
  async function pushPlan(stored: number[][] = []) {
    at(NOW);
    const plan = await createPlan(
      planInput({ title: "Push", exercises: ["Bench", "Row", "Squat"].map((name) => ex(name, { sets: 1, restSecs: 60 })) }),
    );
    if (stored.length > 0) await trackSession(plan, { at: NOW, end: null, sets: stored });
    await renderApp("/");
    return plan;
  }

  test("UI-T18 R-TRK-1: starting a workout slides in the header, one plain block per exercise and the button, then the cards replace the blocks", async () => {
    await pushPlan();
    await fireEvent.press(screen.getByText("Push"));
    expect(screen.getByLabelText(/^Elapsed /)).toBeOnTheScreen();
    expect(screen.getByLabelText("Complete workout")).toBeOnTheScreen();
    expect(placeholders()).toHaveLength(3);
    for (const block of placeholders()) {
      expect(block.props.style).toEqual(expect.arrayContaining([expect.objectContaining({ height: Size.trackingPlaceholder })]));
      expect(block.children).toEqual([]);
    }
    expect(cards()).toHaveLength(0);
    expect(screen.queryByText("Bench")).not.toBeOnTheScreen();
    expect(screen.queryByLabelText("Start rest timer")).not.toBeOnTheScreen();
    await endTransition();
    expect(placeholders()).toHaveLength(0);
    expect(cards()).toHaveLength(3);
    expect(screen.getAllByLabelText("Start rest timer")).toHaveLength(3);
  });

  test("UI-T18 R-TRK-16: resuming with two exercises done brings the third into view once the cards appear", async () => {
    await pushPlan([[60], [40]]);
    await fireEvent.press(screen.getByRole("button", { name: /^Resume Push/ }));
    expect(placeholders()).toHaveLength(3);
    await layOut(0);
    expect(mockScrollTo).not.toHaveBeenCalled();
    await endTransition();
    await layOut(0);
    // Squat: 1000 + 400 / 2 - 600 / 2.
    expect(mockScrollTo).toHaveBeenCalledTimes(1);
    expect(mockScrollTo).toHaveBeenCalledWith({ y: 900, animated: true });
  });

  test("UI-T18 R-TRK-1: with no end of transition reported, the cards appear after the fallback", async () => {
    await pushPlan();
    await fireEvent.press(screen.getByText("Push"));
    await advance(AFTER_TRANSITION_FALLBACK_MS - 1);
    expect(placeholders()).toHaveLength(3);
    await advance(1);
    expect(placeholders()).toHaveLength(0);
    expect(cards()).toHaveLength(3);
  });
});

describe("the keyboard", () => {
  test("UI-T13 R-TRK-17 R-KBD-1: the content scrolls in the shared keyboard-aware view that keeps a focused field a little above the keyboard", async () => {
    await tracking();
    const view = scrollView();
    expect(KEYBOARD_GAP).toBe(Spacing.six);
    expect(view.props.bottomOffset).toBe(KEYBOARD_GAP);
    expect(view.props.keyboardShouldPersistTaps).toBe("handled");
  });
});
