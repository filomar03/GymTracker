import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import React from "react";

import { attempt, DialogHost, showConfirm, showDialog } from "@/components/dialog";
import { Colors } from "@/constants/theme";
import * as ColorScheme from "@/hooks/use-color-scheme";

import {
  currentAlert,
  dialogText,
  dismissDialog,
  doubleTap,
  expectDialog,
  expectNoDialog,
  findHosts,
  pressDialogButton,
} from "../../test/render";

const labels = () =>
  within(currentAlert()!)
    .getAllByRole("button")
    .map((button) => button.props.accessibilityLabel);

/** Runs a store update the way a callback outside React does. */
const show = (...args: Parameters<typeof showDialog>) => act(async () => showDialog(...args));

describe("DialogHost", () => {
  beforeEach(async () => {
    await render(<DialogHost />);
  });

  test("C-D01 R-CMP-DIALOG: showDialog defaults to a single OK", async () => {
    await show("Title", "Message");
    await expectDialog("Title", "Message");
    expect(labels()).toEqual(["OK"]);
    await pressDialogButton("OK");
    expectNoDialog();
  });

  test("C-D02 R-CMP-DIALOG: dialogs queue first in, first out", async () => {
    await show("First");
    await show("Second");
    await expectDialog("First");
    expect(screen.queryByText("Second")).not.toBeOnTheScreen();
    await pressDialogButton("OK");
    await expectDialog("Second");
    await pressDialogButton("OK");
    expectNoDialog();
  });

  test("C-D03 R-CMP-DIALOG: a button runs its onPress and closes", async () => {
    const onPress = jest.fn();
    await show("Title", undefined, [{ text: "Go", onPress }]);
    await pressDialogButton("Go");
    expect(onPress).toHaveBeenCalledTimes(1);
    expectNoDialog();
  });

  test("C-D04 R-NAV-4: a button that opens another dialog replaces the current one, ahead of the queue", async () => {
    await show("First", undefined, [{ text: "Next", onPress: () => showDialog("Chained") }]);
    await show("Queued");
    await pressDialogButton("Next");
    await expectDialog("Chained");
    await pressDialogButton("OK");
    await expectDialog("Queued");
    await pressDialogButton("OK");
    expectNoDialog();
  });

  test("C-D05 R-NAV-4: a backdrop tap runs the cancel button's action", async () => {
    const onCancel = jest.fn();
    const onOther = jest.fn();
    await show("Title", undefined, [
      { text: "Other", onPress: onOther },
      { text: "Cancel", style: "cancel", onPress: onCancel },
    ]);
    await dismissDialog();
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onOther).not.toHaveBeenCalled();
    expectNoDialog();
  });

  test("C-D05 R-NAV-4: Android back runs the cancel button's action", async () => {
    const onCancel = jest.fn();
    await show("Title", undefined, [{ text: "Cancel", style: "cancel", onPress: onCancel }]);
    await fireEvent(findHosts((_props, node) => node.type === "Modal")[0], "requestClose");
    expect(onCancel).toHaveBeenCalledTimes(1);
    expectNoDialog();
  });

  test("C-D05 R-NAV-4: a backdrop tap or Android back with no cancel button does nothing but close", async () => {
    const onPress = jest.fn();
    await show("Title", undefined, [{ text: "Go", onPress }]);
    await dismissDialog();
    expectNoDialog();
    await show("Again", undefined, [{ text: "Go", onPress }]);
    await fireEvent(findHosts((_props, node) => node.type === "Modal")[0], "requestClose");
    expectNoDialog();
    expect(onPress).not.toHaveBeenCalled();
  });

  test("C-D06 R-NAV-4: a tap on the surface does not close", async () => {
    await show("Title");
    await fireEvent.press(currentAlert()!);
    await fireEvent.press(screen.getByText("Title"));
    await expectDialog("Title");
    await pressDialogButton("OK");
  });

  test("C-D08 R-NAV-4: showConfirm puts Cancel first", async () => {
    const onConfirm = jest.fn();
    await act(async () => showConfirm("Sure?", "Really?", "Do it", onConfirm));
    expect(labels()).toEqual(["Cancel", "Do it"]);
    await pressDialogButton("Cancel");
    expect(onConfirm).not.toHaveBeenCalled();
    await act(async () => showConfirm("Sure?", "Really?", "Do it", onConfirm));
    await pressDialogButton("Do it");
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  test("C-D09 R-LAYER-2: attempt returns true without a dialog, and false with the error under the given title", async () => {
    let result = false;
    await act(async () => {
      result = attempt("Failed", () => {});
    });
    expect(result).toBe(true);
    expectNoDialog();

    await act(async () => {
      result = attempt("Failed", () => {
        throw new Error("the reason");
      });
    });
    expect(result).toBe(false);
    await expectDialog("Failed", "the reason");
    await pressDialogButton("OK");
  });

  test("C-D09 R-LAYER-2: a thrown string still shows a readable message", async () => {
    await act(async () => {
      attempt("Failed", () => {
        throw "plain text";
      });
    });
    await expectDialog("Failed", "plain text");
    await pressDialogButton("OK");
  });

  test("C-D10 R-NAV-4: pressing a dialog button twice quickly runs its action once", async () => {
    const onPress = jest.fn();
    await show("Delete?", undefined, [{ text: "Delete", style: "destructive", onPress }]);
    await doubleTap(within(currentAlert()!).getByLabelText("Delete"));
    expect(onPress).toHaveBeenCalledTimes(1);
    expectNoDialog();
  });

  test("C-D10 R-NAV-4: a second quick press runs nothing when another dialog is already next", async () => {
    const onPress = jest.fn();
    await show("Delete?", undefined, [{ text: "Delete", style: "destructive", onPress }]);
    await show("Queued");
    await doubleTap(within(currentAlert()!).getByLabelText("Delete"));
    const queuedStillThere = dialogText().includes("Queued");
    if (queuedStillThere) await pressDialogButton("OK");
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(queuedStillThere).toBe(true);
  });

  test("C-D10 R-NAV-4: a double tap on the backdrop dismisses only the dialog on screen, running its cancel once", async () => {
    const onCancel = jest.fn();
    await show("Delete?", undefined, [{ text: "Cancel", style: "cancel", onPress: onCancel }, { text: "Delete" }]);
    await show("Queued");
    await doubleTap(screen.getByLabelText("Dismiss", { includeHiddenElements: true }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(dialogText()).toContain("Queued");
    await pressDialogButton("OK");
    expectNoDialog();
  });
});

describe("no empty frame between chained dialogs", () => {
  test("C-D04 R-NAV-4: the store never publishes an empty queue while a button chains another dialog", async () => {
    const realHook = React.useSyncExternalStore;
    let subscribe!: (listener: () => void) => () => void;
    let snapshot!: () => { queue: unknown[] };
    jest.spyOn(React, "useSyncExternalStore").mockImplementation(((sub: any, get: any, server: any) => {
      subscribe = sub;
      snapshot = get;
      return realHook(sub, get, server);
    }) as typeof realHook);

    await render(<DialogHost />);
    await show("First", undefined, [{ text: "Next", onPress: () => showDialog("Chained") }]);
    const published: number[] = [];
    const unsubscribe = subscribe(() => published.push(snapshot().queue.length));
    await pressDialogButton("Next");
    unsubscribe();
    expect(published).not.toContain(0);
    expect(published.length).toBeGreaterThan(0);
    await pressDialogButton("OK");
  });
});

describe("colours", () => {
  test.each(["light", "dark"] as const)("C-D07 R-NAV-4: destructive buttons use the destructive colour in %s mode", async (scheme) => {
    jest.spyOn(ColorScheme, "useColorScheme").mockReturnValue(scheme);
    await render(<DialogHost />);
    await show("Delete?", undefined, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive" },
    ]);
    const alert = within(currentAlert()!);
    expect(alert.getByText("Delete")).toHaveStyle({ color: Colors[scheme].destructive });
    expect(alert.getByText("Cancel")).not.toHaveStyle({ color: Colors[scheme].destructive });
    await pressDialogButton("Cancel");
  });
});
