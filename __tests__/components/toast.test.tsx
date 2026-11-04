import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Pressable, Text } from "react-native";

import { showToast, ToastHost } from "@/components/toast";
import { Colors } from "@/constants/theme";
import * as ColorScheme from "@/hooks/use-color-scheme";

import { advance, findHosts, toastText } from "../../test/render";
import { fakeClock } from "../../test/time";

const show = (message: string) => act(async () => showToast(message));

describe("ToastHost", () => {
  beforeEach(async () => {
    fakeClock();
    await render(<ToastHost />);
  });

  test("C-TO01 R-CMP-TOAST: nothing shows until a toast is asked for, and then its message does", async () => {
    expect(toastText()).toBeNull();
    await show("Saved");
    expect(toastText()).toBe("Saved");
  });

  test("C-TO02 R-CMP-TOAST: it goes away by itself after a few seconds", async () => {
    await show("Saved");
    await advance(2999);
    expect(toastText()).toBe("Saved");
    await advance(1);
    expect(toastText()).toBeNull();
  });

  test("C-TO03 R-CMP-TOAST: a second toast replaces the first and gets its full time", async () => {
    await show("First");
    await advance(2000);
    await show("Second");
    expect(toastText()).toBe("Second");
    expect(screen.queryByText("First")).not.toBeOnTheScreen();
    await advance(2000);
    expect(toastText()).toBe("Second");
    await advance(1000);
    expect(toastText()).toBeNull();
  });
});

describe("over a screen", () => {
  test("C-TO04 R-CMP-TOAST: it has no backdrop, lets touches through, and the screen stays usable", async () => {
    fakeClock();
    const onPress = jest.fn();
    await render(
      <>
        <Pressable accessibilityLabel="Under" onPress={onPress}>
          <Text>Under</Text>
        </Pressable>
        <ToastHost />
      </>,
    );
    await show("Saved");
    expect(screen.getByTestId("toast").props.pointerEvents).toBe("none");
    expect(findHosts((props) => props.accessibilityLabel === "Dismiss")).toEqual([]);
    await fireEvent.press(screen.getByLabelText("Under"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test.each(["light", "dark"] as const)("C-TO05 R-CMP-TOAST: it uses the theme's colours in %s mode", async (scheme) => {
    fakeClock();
    jest.spyOn(ColorScheme, "useColorScheme").mockReturnValue(scheme);
    await render(<ToastHost />);
    await show("Saved");
    expect(screen.getByText("Saved")).toHaveStyle({ color: Colors[scheme].text });
    const surface = screen.getByTestId("toast").children[0];
    expect(surface).toHaveStyle({ backgroundColor: Colors[scheme].backgroundSelected });
  });
});
