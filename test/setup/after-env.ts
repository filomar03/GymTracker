// Imported first: Testing Library registers its own cleanup when it loads, so
// rendered trees are unmounted before the checks below run.
import "@testing-library/react-native";
import "@testing-library/react-native/matchers";
import "expo-router/testing-library";

import { Vibration } from "react-native";

import { hideToast } from "@/components/toast";
import { transaction } from "@/db/client";
import { timerCache } from "@/utils/tracking-timers";

import { assertNoUnexpectedNaNBind, resetDb, resetNaNBinds } from "../db";
import { assertDbConsistent, resetInconsistencyAllowance } from "../invariants";
import { installAppStateFake } from "../mocks/app-state";
import { resetHaptics } from "../mocks/haptics";
import { resetVolumeKey } from "../mocks/volume-key";
import { drainDialogs } from "../render";

// The official Jest setups: react-native-gesture-handler/jestSetup.js, and the
// mocks react-native-reanimated and react-native-worklets ship, as
// expo-router/testing-library wires them.
require("react-native-gesture-handler/jestSetup");
jest.mock("react-native-worklets", () => require("react-native-worklets/src/mock"));
jest.mock("react-native-reanimated", () => {
  const Reanimated = require("react-native-reanimated/mock");
  Reanimated.default.call = () => {};
  return Reanimated;
});
// The mock react-native-keyboard-controller ships: KeyboardAwareScrollView is
// a plain ScrollView and KeyboardProvider a pass-through.
jest.mock("react-native-keyboard-controller", () => require("react-native-keyboard-controller/jest"));

/** A leaked `transaction` depth would make every later write join a dead transaction. */
function assertTransactionsAreFresh(): void {
  let joined = false;
  transaction((db) => {
    try {
      // Fails inside the real transaction a fresh call opens.
      db.execSync("BEGIN");
      joined = true;
      db.execSync("ROLLBACK");
    } catch {
      // Expected.
    }
  });
  if (joined) throw new Error("A previous test leaked a transaction: transaction() did not open one");
}

beforeEach(() => {
  resetDb();
  resetNaNBinds();
  resetInconsistencyAllowance();
  timerCache.clear();
  assertTransactionsAreFresh();
  installAppStateFake();
  resetVolumeKey();
  resetHaptics();
  // The preset's Vibration is already a mock, which `restoreAllMocks` leaves as it is.
  jest.spyOn(Vibration, "vibrate").mockImplementation(() => {}).mockClear();
  jest.spyOn(Vibration, "cancel").mockImplementation(() => {}).mockClear();
});

// Separate hooks, so one failing still lets the others run.
afterEach(async () => {
  await drainDialogs();
});

// A toast is module state too, and has a timer of its own.
afterEach(() => {
  hideToast();
});

afterEach(() => {
  assertDbConsistent();
});

afterEach(() => {
  assertNoUnexpectedNaNBind();
});

afterEach(() => {
  if ((setTimeout as unknown as { clock?: unknown }).clock !== undefined) jest.runOnlyPendingTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
});
