import type { NativeStackHeaderProps, NativeStackNavigationOptions } from "expo-router";
import { useContext, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { useRegisteredActions } from "@/components/app-bar-actions";
import { IconButton } from "@/components/icon-button";
import { ThemedText } from "@/components/themed-text";
import { Size, Spacing, Type } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export interface AppBarProps {
  title: string;
  /** Shown as a back button when given. */
  onBack?: () => void;
  /** Icon actions on the right. */
  actions?: ReactNode;
}

/**
 * The one app bar every screen shows: taller than the system's, a large bold
 * left-aligned title, a back button when the screen can go back, and icon
 * actions on the right. Presentational; `renderAppBar` wires it to a stack.
 */
export function AppBar({ title, onBack, actions }: AppBarProps) {
  const theme = useTheme();
  const insets = useContext(SafeAreaInsetsContext);
  return (
    <View
      style={[styles.bar, { backgroundColor: theme.background, height: Size.appBarHeight + (insets?.top ?? 0), paddingTop: insets?.top ?? 0 }]}
    >
      {onBack && <IconButton symbol={{ ios: "chevron.left", android: "chevron_left" }} label="Back" onPress={onBack} />}
      <ThemedText accessibilityRole="header" numberOfLines={1} style={styles.title}>
        {title}
      </ThemedText>
      <View style={styles.actions}>{actions}</View>
    </View>
  );
}

/**
 * The stack navigators' `header` option: an `AppBar` titled by the screen's
 * `title` option, with the actions the screen registered (`useAppBarActions`)
 * and the navigator's back when there is somewhere to go back to.
 */
export function renderAppBar(props: NativeStackHeaderProps) {
  return <StackAppBar {...props} />;
}

/**
 * The `screenOptions` every stack shares: the app bar as header, and pushed
 * screens sliding in across the full width (about 200 ms, easing in and out)
 * instead of Android's short, fading push. iOS resolves `ios_from_right` to its
 * own push, which already is a full-width slide.
 */
export const stackScreenOptions: NativeStackNavigationOptions = {
  header: renderAppBar,
  animation: "ios_from_right",
};

function StackAppBar({ navigation, route, options, back }: NativeStackHeaderProps) {
  const actions = useRegisteredActions(route.key);
  const title = typeof options.headerTitle === "string" ? options.headerTitle : (options.title ?? route.name);
  return <AppBar title={title} onBack={back ? () => navigation.goBack() : undefined} actions={actions} />;
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
  },
  title: {
    ...Type.title,
    flex: 1,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.one,
  },
});
