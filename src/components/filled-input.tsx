import type { ComponentRef, Ref } from "react";
import { StyleSheet, TextInput, type TextInputProps } from "react-native";

import { Radius, Size, Spacing, Type } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export interface FilledInputProps extends TextInputProps {
  /** `heading` sets the text at the shared in-content title size. */
  variant?: "body" | "heading";
  /** Fill colour role; `field` suits a field on a card, `backgroundElement` one on the screen. */
  fill?: "field" | "backgroundElement";
  /** The underlying `TextInput`, e.g. to blur it. */
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

/**
 * A soft filled text field: no border, rounded, theme text and placeholder
 * colours. Everything else is a plain `TextInput`.
 */
export function FilledInput({ variant = "body", fill = "field", style, ...rest }: FilledInputProps) {
  const theme = useTheme();
  return (
    <TextInput
      placeholderTextColor={theme.textSecondary}
      {...rest}
      style={[
        styles.input,
        variant === "heading" ? Type.heading : Type.body,
        { backgroundColor: theme[fill], color: theme.text },
        rest.multiline && styles.multiline,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: Size.inputHeight,
    borderRadius: Radius.small,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  multiline: {
    paddingVertical: Spacing.two,
    textAlignVertical: "top",
  },
});
