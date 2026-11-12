import { forwardRef } from "react";
import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewProps,
  type KeyboardAwareScrollViewRef,
} from "react-native-keyboard-controller";

import { Spacing } from "@/constants/theme";

/** How far above the keyboard a focused field (or its caret) sits (R-KBD-1). */
export const KEYBOARD_GAP = Spacing.six;

/**
 * The scroll view of every screen with text fields (R-KBD-1): a focused field,
 * or the caret of a multiline one, is kept a little above the keyboard, and the
 * scrollable area extends while the keyboard is open, so fields at the end of
 * the content can rise too. Taps reach the content while the keyboard is open.
 * Any other ScrollView prop, and the ref (with `scrollTo`), pass through.
 */
export const KeyboardScrollView = forwardRef<
  KeyboardAwareScrollViewRef,
  Omit<KeyboardAwareScrollViewProps, "bottomOffset" | "keyboardShouldPersistTaps">
>(function KeyboardScrollView(props, ref) {
  return (
    <KeyboardAwareScrollView
      {...props}
      ref={ref}
      bottomOffset={KEYBOARD_GAP}
      keyboardShouldPersistTaps="handled"
    />
  );
});
