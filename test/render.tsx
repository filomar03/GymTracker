/**
 * Rendering helpers for UI tests (design D9, D14, D18).
 */
import { act, cleanup, fireEvent, render, screen, within, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import path from "node:path";
import type { ReactElement, ReactNode } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { createGestureController } from "react-native-gesture-handler/jest-utils";
import type { TestInstance } from "test-renderer";

import { DialogHost } from "@/components/dialog";
import { ToastHost } from "@/components/toast";
import { SLIDER_TRACK_INSET } from "@/components/tracking-set-row";
import { sliderXOf } from "@/utils/slider";

import { fakeClock } from "./time";

const APP_DIR = path.resolve(__dirname, "../src/app");

/** Time for navigation transitions and focus effects to finish. */
const SETTLE_MS = 400;

/** Runs fake timers forward by `ms`, inside `act`. */
export async function advance(ms: number): Promise<void> {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

/** Lets a navigation or focus effect finish. Moves the clock by `SETTLE_MS`. */
export async function settle(): Promise<void> {
  await advance(SETTLE_MS);
}

/**
 * Mounts the real `src/app` through Expo Router, layouts included, at
 * `initialUrl`. `renderRouter` turns on fake timers and keeps the current time,
 * so an `at(...)` before it stays in effect.
 */
export async function renderApp(initialUrl = "/") {
  const result = await renderRouter(APP_DIR, { initialUrl });
  await settle();
  return result;
}

/** What the root layout gives every screen: the gesture root and the dialog and toast hosts. */
function RootLayoutShell({ children }: { children: ReactNode }) {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {children}
      <DialogHost />
      <ToastHost />
    </GestureHandlerRootView>
  );
}

/**
 * Renders a leaf component with what the root layout gives it: the gesture
 * root and the dialog and toast hosts. `rerender` keeps them (a wrapper), so
 * a rerendered component is updated, not remounted.
 */
export async function renderWithDialogs(ui: ReactElement) {
  fakeClock();
  return render(ui, { wrapper: RootLayoutShell });
}

/** Host elements in the rendered tree whose props satisfy `predicate`. */
export function findHosts(predicate: (props: Record<string, any>, node: TestInstance) => boolean): TestInstance[] {
  return screen.container.queryAll((node) => predicate(node.props, node), { includeSelf: false });
}

/**
 * Ends the opening transition of the top stack screen, as the native stack
 * reports it (`onAppear`, emitted as `transitionEnd`). Jest runs no native
 * transition, so without this only `useAfterTransition`'s fallback fires.
 */
export async function endTransition(): Promise<void> {
  const stackScreens = findHosts((_props, node) => node.type === "RNSScreen" && node.parent?.type === "RNSScreenStack");
  await act(async () => {
    stackScreens[stackScreens.length - 1].props.onAppear({ nativeEvent: {} });
  });
}

/** The dialog on screen, or null. */
export function currentAlert(): TestInstance | null {
  return findHosts((props) => props.accessibilityRole === "alert")[0] ?? null;
}

function alertTitle(alert: TestInstance): string {
  const texts = within(alert).queryAllByText(/.*/);
  return texts.length > 0 ? String(texts[0].children.join("")) : "(no title)";
}

/** The keyboard-aware scroll view (R-KBD-1) holding `inside`: its nearest ancestor with a `bottomOffset`. */
export function keyboardScrollViewOf(inside: TestInstance): TestInstance {
  let node: TestInstance | null = inside.parent;
  while (node && node.props.bottomOffset === undefined) node = node.parent;
  if (!node) throw new Error("Not inside a keyboard-aware scroll view");
  return node;
}

/** The message of the toast on screen, or null. */
export function toastText(): string | null {
  const toast = screen.queryByTestId("toast");
  return toast === null ? null : within(toast).queryAllByText(/.*/)[0].children.join("");
}

/** Waits for a dialog with this title (and message, when given) and returns it. */
export async function expectDialog(title: string, message?: string | RegExp): Promise<TestInstance> {
  return waitFor(() => {
    const alert = currentAlert();
    if (!alert) throw new Error(`Expected a dialog titled "${title}", none is showing`);
    within(alert).getByText(title);
    if (message !== undefined) within(alert).getByText(message);
    return alert;
  });
}

/** The text of the dialog on screen, title and message, or "" when none is showing. */
export function dialogText(): string {
  const alert = currentAlert();
  if (!alert) return "";
  return within(alert)
    .queryAllByText(/.*/)
    .map((node) => node.children.join(""))
    .join("\n");
}

/** Asserts that no dialog is showing. */
export function expectNoDialog(): void {
  const alert = currentAlert();
  if (alert) throw new Error(`Expected no dialog, "${alertTitle(alert)}" is showing`);
}

/** Presses a button of the dialog on screen. */
export async function pressDialogButton(label: string): Promise<void> {
  const alert = currentAlert();
  if (!alert) throw new Error(`Cannot press "${label}": no dialog is showing`);
  await fireEvent.press(within(alert).getByLabelText(label));
}

/** Taps the dimmed backdrop, as a user dismissing the dialog would. */
export async function dismissDialog(): Promise<void> {
  // `accessibilityViewIsModal` on the surface hides its sibling from queries.
  await fireEvent.press(screen.getByLabelText("Dismiss", { includeHiddenElements: true }));
}

/**
 * Empties the dialog queue, which is module state and outlives every render.
 * Throws when an alert the test did not consume was still showing, naming it,
 * so an unexpected error dialog never passes silently.
 */
export async function drainDialogs(): Promise<void> {
  await render(<DialogHost />);
  const titles: string[] = [];
  for (let alert = currentAlert(); alert !== null; alert = currentAlert()) {
    titles.push(alertTitle(alert));
    await dismissDialog();
  }
  await cleanup();
  if (titles.length > 0) {
    throw new Error(`The test left dialogs open: ${titles.map((title) => `"${title}"`).join(", ")}`);
  }
}

/** The press handler `fireEvent` would reach from `element`: the nearest one up the tree. */
function pressHandlerOf(element: TestInstance): (event: unknown) => void {
  for (let fiber = element.unstable_fiber; fiber; fiber = fiber.return) {
    const handler = fiber.memoizedProps?.onPress;
    if (typeof handler === "function") return handler;
  }
  throw new Error("Nothing handles a press on this element");
}

/**
 * Two presses inside one `act`, with no re-render or timer between them: the
 * closest Jest gets to a real double tap landing before a navigation transition
 * unmounts the screen. `fireEvent` cannot do this, as each call opens its own `act`.
 */
export async function doubleTap(element: TestInstance): Promise<void> {
  const press = pressHandlerOf(element);
  const event = { nativeEvent: {}, persist() {} };
  await act(async () => {
    press(event);
    press(event);
  });
}

/** The titles of the mounted stack headers, deepest last: the native header only shows them as a prop. */
export function headerTitles(): string[] {
  return findHosts((_props, node) => node.type === "RNSScreenStackHeaderConfig").map((node) => node.props.title);
}

/** The long-press gesture of the `HoldDetector` around `element` (a rest-timer control), or null. */
function holdGesture(element: TestInstance) {
  // The detector's host wraps the control directly; any further up is another gesture's.
  const detector = element.parent;
  if (!detector?.props.handlerTags) return null;
  // Resolved to the registered gesture, so its `enabled` is honoured.
  const controller = createGestureController({
    type: "LongPressGestureHandler",
    handlerTag: detector.props.handlerTags[0],
    config: {},
    detectorCallbacks: { jsEventHandler: detector.props.onGestureHandlerStateChange },
  } as never);
  return { controller, handlerTag: detector.props.handlerTags[0] as number };
}

/** The handler tag of the hold around `element`, or null: a remounted detector gets a new one. */
export function holdTag(element: TestInstance): number | null {
  return holdGesture(element)?.handlerTag ?? null;
}

/**
 * Puts a finger on the rest-timer control `element` and keeps it there past
 * the hold time: its long-press gesture begins and activates, which is when
 * the hold acts. `lift` then ends it. A control without a hold, or with its
 * hold off, does nothing.
 */
export async function startHold(element: TestInstance): Promise<{ lift: () => Promise<void> }> {
  const gesture = holdGesture(element);
  if (!gesture) return { lift: async () => {} };
  await act(async () => {
    gesture.controller.begin();
    gesture.controller.activate();
  });
  return { lift: () => act(async () => gesture.controller.end()) };
}

/** A whole rest-timer hold: the finger held past the hold time, then lifted. */
export async function hold(element: TestInstance): Promise<void> {
  const { lift } = await startHold(element);
  await lift();
}

/** A finger put on `element` that moves away before the hold time: the gesture fails unactivated. */
export async function abandonHold(element: TestInstance): Promise<void> {
  const gesture = holdGesture(element);
  if (!gesture) return;
  await act(async () => {
    gesture.controller.begin();
    gesture.controller.fail();
  });
}

/** Long-presses the summary card showing `title`. */
export async function longPressCard(title: string): Promise<void> {
  await fireEvent(screen.getByText(title), "longPress");
}

/** Goes back as the system would. */
export async function goBack(): Promise<void> {
  await act(async () => router.back());
  await settle();
}

/**
 * Presses whichever control creates a plan on the home screen: the new-plan
 * card at the end of the list, or "Create your first plan" when the list is empty.
 */
export async function pressCreate(): Promise<void> {
  const control = screen.queryByLabelText("Create plan") ?? screen.getByLabelText("Create your first plan");
  await fireEvent.press(control);
  await settle();
}

/** Opens the create screen from home, as a user would. */
export async function openCreateScreen() {
  const app = await renderApp("/");
  await pressCreate();
  return app;
}

/** Presses a button of the current screen by its label, and lets navigation finish. */
export async function pressButton(label: string | RegExp): Promise<void> {
  await fireEvent.press(screen.getByLabelText(label));
  await settle();
}

/** Types into a field, then ends editing the way the keyboard's "done" does. */
export async function typeAndSubmit(input: TestInstance, text: string): Promise<void> {
  await fireEvent.changeText(input, text);
  await fireEvent(input, "submitEditing");
}

/** Opens the weight field of `set` (1-based), types `text` and submits it. */
export async function typeWeight(set: number, text: string, index = 0): Promise<void> {
  await fireEvent.press(screen.getAllByLabelText(`Type weight for set ${set}`)[index]);
  await typeAndSubmit(screen.getByLabelText(`Weight for set ${set}`), text);
}

/** What the plan form's fields hold; every number is text, as typed. */
export interface FormRow {
  name?: string;
  tips?: string;
  sets?: string;
  reps?: string;
  rir?: string;
  rest?: string;
  sliderStep?: string;
}

/** The Sets, Reps, RIR and Rest inputs of row `index`. They carry no label, only their keyboard. */
export function numberFields(index: number): { sets: TestInstance; reps: TestInstance; rir: TestInstance; rest: TestInstance } {
  const fields = findHosts((props, node) => node.type === "TextInput" && props.keyboardType === "numeric");
  const [sets, reps, rir, rest] = fields.slice(index * 4, index * 4 + 4);
  return { sets, reps, rir, rest };
}

/** Types into row `index` of the plan form the fields that are given. */
export async function fillRow(index: number, row: FormRow): Promise<void> {
  if (row.name !== undefined) {
    await fireEvent.changeText(screen.getAllByPlaceholderText("Exercise")[index], row.name);
  }
  if (row.tips !== undefined) {
    await fireEvent.changeText(screen.getAllByPlaceholderText("Tips (optional)")[index], row.tips);
  }
  const fields = numberFields(index);
  for (const key of ["sets", "reps", "rir", "rest"] as const) {
    const text = row[key];
    if (text !== undefined) await fireEvent.changeText(fields[key], text);
  }
  if (row.sliderStep !== undefined) await fireEvent.changeText(stepField(index), row.sliderStep);
}

/** The slider step input of row `index`. */
export function stepField(index: number): TestInstance {
  return screen.getAllByLabelText("Slider step")[index];
}

/** Ends editing of row `index`'s name field, committing the name. */
export async function commitName(index: number): Promise<void> {
  await fireEvent(screen.getAllByPlaceholderText("Exercise")[index], "endEditing");
}

/** Types a title and one row per entry, adding rows as needed. */
export async function fillPlanForm(title: string, rows: FormRow[]): Promise<void> {
  await fireEvent.changeText(screen.getByPlaceholderText("Plan name"), title);
  for (const [index, row] of rows.entries()) {
    if (index > 0) await fireEvent.press(screen.getByLabelText("Add exercise"));
    await fillRow(index, row);
  }
}

/** A complete row: 3 × 8 at RIR 2 with 90 s of rest, unless overridden. */
export function formRow(overrides: FormRow = {}): FormRow {
  return { name: "Bench", sets: "3", reps: "8", rir: "2", rest: "90", ...overrides };
}

/** The layout width a weight slider is given before a test drags it. */
export const SLIDER_WIDTH = 300;

/**
 * Drives weight slider `index` (in screen order) through its real gesture
 * callbacks, a finger moving to where a value sits on the track: `to` drags
 * (the label shows the live value, nothing is recorded), `end` lifts the
 * finger, `cancel` aborts the drag. The slider's box is laid out
 * `SLIDER_WIDTH` wide first, as the native layout would.
 */
export async function dragWeight(index = 0) {
  const native = screen.getAllByRole("adjustable")[index];
  let detector: TestInstance | null = native;
  while (detector && !detector.props.handlerTags) detector = detector.parent;
  if (!detector) throw new Error(`Weight slider ${index} has no gesture detector`);
  const box = detector.children[0] as TestInstance;
  await fireEvent(box, "layout", { nativeEvent: { layout: { width: SLIDER_WIDTH, height: 56 } } });
  const controller = createGestureController({
    type: "PanGestureHandler",
    handlerTag: detector.props.handlerTags[0],
    config: {},
    detectorCallbacks: { jsEventHandler: detector.props.onGestureHandlerStateChange },
  } as never);
  const step = (run: () => void) => act(async () => run());
  const xOf = (value: number) => {
    const { minimumValue: min, maximumValue: max, step: grid } = native.props;
    return sliderXOf(value, SLIDER_WIDTH, SLIDER_TRACK_INSET, { min, max, step: grid });
  };
  let active = false;
  return {
    /** Moves the finger to `value` (or to `x` dp, with `{ x }`), activating the drag on the first move. */
    to: (target: number | { x: number }) => {
      const x = typeof target === "number" ? xOf(target) : target.x;
      const first = !active;
      active = true;
      return step(() => {
        if (first) {
          controller.begin({ x } as never);
          controller.activate({ x } as never);
        } else {
          controller.update({ x } as never);
        }
      });
    },
    end: () => step(() => controller.end()),
    cancel: () => step(() => controller.cancel()),
  };
}

/** A whole drag of weight slider `index` to `value`, released there. */
export async function slideWeight(index: number, value: number): Promise<void> {
  const drag = await dragWeight(index);
  await drag.to(value);
  await drag.end();
}

/**
 * Fires `event` on weight slider `index`'s native control, as its
 * accessibility actions do (it takes no touches, so `fireEvent` would skip it).
 */
export async function fireNativeSlider(index: number, event: "valueChange" | "slidingComplete", value: number): Promise<void> {
  const native = screen.getAllByRole("adjustable")[index];
  const handler = event === "valueChange" ? native.props.onValueChange : native.props.onSlidingComplete;
  await act(async () => handler?.(value));
}
