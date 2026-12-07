import { act, fireEvent, screen } from "@testing-library/react-native";
import { router, Stack } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { useCallback, useEffect, useState } from "react";
import { Text } from "react-native";

import { useFocusLoad } from "@/hooks/use-focus-load";

import { settle } from "../../test/render";

/** What happened, in order: loads (with the key they loaded), blurs, the first passive effect. */
let log: string[] = [];

/** A screen loading `key` through the hook; "next key" changes what it loads. */
function Probe() {
  const [key, setKey] = useState(1);
  const [shown, setShown] = useState<number | undefined>(undefined);
  // Declared before the hook: a load from a focus (passive) effect would come after it.
  useEffect(() => {
    log.push("passive effect");
  }, []);
  const load = useCallback(() => {
    log.push(`load ${key}`);
    setShown(key);
  }, [key]);
  const blur = useCallback(() => log.push("blur"), []);
  useFocusLoad(load, blur);
  return (
    <>
      <Text>{shown === undefined ? "blank" : `shown ${shown}`}</Text>
      <Text onPress={() => setKey((k) => k + 1)}>next key</Text>
    </>
  );
}

async function openProbe() {
  log = [];
  await renderRouter(
    {
      _layout: () => <Stack />,
      index: Probe,
      other: () => <Text>other</Text>,
    },
    { initialUrl: "/" },
  );
  await settle();
}

describe("useFocusLoad", () => {
  test("C-M13: opening loads once, in the layout phase, before any passive effect of the first commit", async () => {
    await openProbe();
    expect(log).toEqual(["load 1", "passive effect"]);
    expect(screen.getByText("shown 1")).toBeOnTheScreen();
  });

  test("C-M13: leaving runs the blur cleanup, and each return loads once more", async () => {
    await openProbe();
    for (const round of [1, 2]) {
      await act(async () => router.push("./other"));
      await settle();
      expect(log.slice(-1)).toEqual(["blur"]);
      await act(async () => router.back());
      await settle();
      expect(log.filter((entry) => entry === "load 1")).toHaveLength(1 + round);
    }
  });

  test("C-M13: unmounting runs the blur cleanup", async () => {
    await openProbe();
    await screen.unmount();
    expect(log).toEqual(["load 1", "passive effect", "blur"]);
  });

  test("C-M13: a new load runs once, before the frame, while the screen stays focused", async () => {
    await openProbe();
    log = [];
    await fireEvent.press(screen.getByText("next key"));
    expect(screen.getByText("shown 2")).toBeOnTheScreen();
    expect(log.filter((entry) => entry.startsWith("load"))).toEqual(["load 2"]);
  });
});
