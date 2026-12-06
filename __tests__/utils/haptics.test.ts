import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

import { holdPulse } from "@/utils/haptics";

const mock = Haptics as unknown as typeof import("../../test/mocks/haptics");

describe("holdPulse", () => {
  afterEach(() => jest.restoreAllMocks());

  test("U-39: Android plays the system long-press haptic", () => {
    jest.replaceProperty(Platform, "OS", "android");
    holdPulse();
    expect(mock.performAndroidHapticsAsync).toHaveBeenCalledWith("long-press");
    expect(mock.impactAsync).not.toHaveBeenCalled();
  });

  test("U-39: iOS plays a medium impact", () => {
    jest.replaceProperty(Platform, "OS", "ios");
    holdPulse();
    expect(mock.impactAsync).toHaveBeenCalledWith("medium");
    expect(mock.performAndroidHapticsAsync).not.toHaveBeenCalled();
  });

  test("U-39: a device without haptics rejects, and the rejection is swallowed", async () => {
    jest.replaceProperty(Platform, "OS", "ios");
    const unhandled = jest.fn();
    process.on("unhandledRejection", unhandled);
    try {
      mock.impactAsync.mockImplementationOnce(() => Promise.reject(new Error("no haptics")));
      expect(() => holdPulse()).not.toThrow();
      // Node reports an unhandled rejection after the microtasks drain.
      await new Promise((resolve) => setImmediate(resolve));
      await new Promise((resolve) => setImmediate(resolve));
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off("unhandledRejection", unhandled);
    }
  });
});
