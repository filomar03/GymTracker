import { act, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { SwipePager } from "@/components/swipe-pager";

import { findHosts } from "../../test/render";

/** The latest config of the pager's gesture, so a test can run its real callbacks. */
let mockPan: {
  onActivate: () => void;
  onUpdate: (event: { translationX: number }) => void;
  onDeactivate: (event: { velocityX: number }) => void;
};

jest.mock("react-native-gesture-handler", () => {
  const actual = jest.requireActual("react-native-gesture-handler");
  const usePanGesture = (config: typeof mockPan) => {
    mockPan = config;
    return actual.usePanGesture(config);
  };
  // A Proxy, as spreading would read the package's deprecated getters.
  return new Proxy(actual, { get: (target, key) => (key === "usePanGesture" ? usePanGesture : target[key]) });
});


function Pager({ index, onIndexChange = () => {} }: { index: number; onIndexChange?: (index: number) => void }) {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SwipePager index={index} onIndexChange={onIndexChange}>
        <Text>Page one</Text>
        <Text>Page two</Text>
      </SwipePager>
    </GestureHandlerRootView>
  );
}

/** The track's horizontal offset, as the screen would draw it. */
function trackOffset(): number {
  const [track] = findHosts((props) => {
    const flat = [props.style].flat(Infinity).filter(Boolean);
    return flat.some((style) => style.transform !== undefined);
  });
  const style = Object.assign({}, ...[track.props.style].flat(Infinity).filter(Boolean));
  return style.transform[0].translateX;
}

const WIDTH = 750;

describe("SwipePager", () => {
  test("C-M01 R-CMP-PAGER: both pages stay mounted", async () => {
    await render(<Pager index={0} />);
    expect(screen.getByText("Page one")).toBeOnTheScreen();
    expect(screen.getByText("Page two")).toBeOnTheScreen();
  });

  test("C-M01 R-SESS-1: the index prop switches page", async () => {
    const view = await render(<Pager index={0} />);
    expect(trackOffset()).toBeCloseTo(0);
    await view.rerender(<Pager index={1} />);
    // The mock applies the transition at once; the next render shows where it landed.
    await view.rerender(<Pager index={1} />);
    expect(trackOffset()).toBe(-WIDTH);
    expect(screen.getByText("Page one")).toBeOnTheScreen();
  });

  test("C-M01 R-SESS-1: a swipe past the middle settles on the next page and fires onIndexChange", async () => {
    const onIndexChange = jest.fn();
    await render(<Pager index={0} onIndexChange={onIndexChange} />);
    await act(async () => {
      mockPan.onActivate();
      mockPan.onUpdate({ translationX: -WIDTH * 0.6 });
      mockPan.onDeactivate({ velocityX: 0 });
    });
    expect(onIndexChange).toHaveBeenCalledWith(1);
  });

  test("C-M01 R-CMP-PAGER: a short slow swipe snaps back without firing", async () => {
    const onIndexChange = jest.fn();
    await render(<Pager index={0} onIndexChange={onIndexChange} />);
    await act(async () => {
      mockPan.onActivate();
      mockPan.onUpdate({ translationX: -WIDTH * 0.2 });
      mockPan.onDeactivate({ velocityX: 0 });
    });
    expect(onIndexChange).not.toHaveBeenCalled();
  });

  test("C-M01 R-CMP-PAGER: a fling changes page whatever the distance, and never past the last", async () => {
    const onIndexChange = jest.fn();
    await render(<Pager index={0} onIndexChange={onIndexChange} />);
    await act(async () => {
      mockPan.onActivate();
      mockPan.onUpdate({ translationX: -10 });
      mockPan.onDeactivate({ velocityX: -2000 });
    });
    expect(onIndexChange).toHaveBeenCalledWith(1);

    onIndexChange.mockClear();
    await render(<Pager index={1} onIndexChange={onIndexChange} />);
    await act(async () => {
      mockPan.onActivate();
      mockPan.onUpdate({ translationX: -10 });
      mockPan.onDeactivate({ velocityX: -2000 });
    });
    expect(onIndexChange).not.toHaveBeenCalled();
  });
});
