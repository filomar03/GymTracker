import { act, fireEvent, screen } from "@testing-library/react-native";
import { Stack } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { useState } from "react";
import { Text } from "react-native";

import { AFTER_TRANSITION_FALLBACK_MS, useAfterTransition } from "@/hooks/use-after-transition";

import { advance, findHosts } from "../../test/render";

/** Each render of the probe screen, with what the hook returned. */
let renders: boolean[] = [];

function Probe() {
  const arrived = useAfterTransition();
  renders.push(arrived);
  return <Text>{arrived ? "arrived" : "sliding"}</Text>;
}

/** A screen that mounts and unmounts the probe on each press of "toggle". */
function Toggle() {
  const [shown, setShown] = useState(false);
  return (
    <>
      <Text onPress={() => setShown((value) => !value)}>toggle</Text>
      {shown && <Probe />}
    </>
  );
}

/** A stack with a home screen under the probe, opened at `/probe` (no transition reported). */
async function openProbe() {
  renders = [];
  await renderRouter(
    {
      _layout: () => <Stack />,
      index: () => <Text>home</Text>,
      probe: Probe,
    },
    { initialUrl: "/probe" },
  );
}

/** Calls a native event prop of the probe screen's `RNSScreen`, as the native stack would. */
async function fireScreenEvent(name: "onAppear" | "onDisappear") {
  const hosts = findHosts((props, node) => node.type === "RNSScreen" && node.parent?.type === "RNSScreenStack");
  const probe = hosts[hosts.length - 1];
  await act(async () => {
    probe.props[name]({ nativeEvent: {} });
  });
}

describe("useAfterTransition", () => {
  test("C-M12: false while sliding in, true once the opening transition ends, before the fallback", async () => {
    await openProbe();
    expect(screen.getByText("sliding")).toBeOnTheScreen();
    await fireScreenEvent("onAppear");
    expect(screen.getByText("arrived")).toBeOnTheScreen();
  });

  test("C-M12: a closing transition's end is ignored", async () => {
    await openProbe();
    await fireScreenEvent("onDisappear");
    expect(screen.getByText("sliding")).toBeOnTheScreen();
  });

  test("C-M12: with no transition reported, true after the fallback, and not a moment before", async () => {
    await openProbe();
    await advance(AFTER_TRANSITION_FALLBACK_MS - 1);
    expect(screen.getByText("sliding")).toBeOnTheScreen();
    await advance(1);
    expect(screen.getByText("arrived")).toBeOnTheScreen();
  });

  test("C-M12: one-way: a later transition or more time changes nothing", async () => {
    await openProbe();
    await fireScreenEvent("onAppear");
    const count = renders.length;
    await fireScreenEvent("onDisappear");
    await fireScreenEvent("onAppear");
    await advance(AFTER_TRANSITION_FALLBACK_MS * 2);
    expect(screen.getByText("arrived")).toBeOnTheScreen();
    expect(renders.slice(count).every(Boolean)).toBe(true);
  });

  test("C-M12: unmounted before either, it clears its fallback timer", async () => {
    await renderRouter({ _layout: () => <Stack />, index: Toggle }, { initialUrl: "/" });
    const set = jest.spyOn(global, "setTimeout");
    const clear = jest.spyOn(global, "clearTimeout");
    await fireEvent.press(screen.getByText("toggle"));
    expect(screen.getByText("sliding")).toBeOnTheScreen();
    const fallbacks = set.mock.results.filter((_result, i) => set.mock.calls[i][1] === AFTER_TRANSITION_FALLBACK_MS).map((result) => result.value);
    expect(fallbacks).toHaveLength(1);
    await fireEvent.press(screen.getByText("toggle"));
    expect(screen.queryByText("sliding")).not.toBeOnTheScreen();
    expect(clear.mock.calls.map((call) => call[0])).toContain(fallbacks[0]);
  });
});
