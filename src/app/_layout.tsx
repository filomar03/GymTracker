import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { stackScreenOptions } from '@/components/app-bar';
import { AnimatedSplashOverlay } from '@/components/splash-overlay';
import { Colors } from '@/constants/theme';
import { DialogHost } from '@/components/dialog';
import { ToastHost } from '@/components/toast';

SplashScreen.preventAutoHideAsync();

// Root stack layout. The (tabs) group provides the top-level navbar
// (Workouts | Progress); detail routes are pushed here.
// The navigation themes with the app's own background, so every scene (and so
// every card on it) sits on the colour the theme defines.
const LightNavigationTheme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: Colors.light.background } };
const DarkNavigationTheme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: Colors.dark.background } };

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    // GestureHandlerRootView is required by the GestureDetector rows of the
    // create screen's drag-to-reorder list.
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* Keyboard events for the keyboard-aware scroll views (tracking screen). */}
      <KeyboardProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkNavigationTheme : LightNavigationTheme}>
          <AnimatedSplashOverlay />
          <Stack screenOptions={stackScreenOptions}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="workouts/create" options={{ title: "New plan" }} />
            <Stack.Screen name="workouts/view/[planId]" options={{ title: "Plan" }} />
            <Stack.Screen name="workouts/edit/[planId]" options={{ title: "Edit plan" }} />
            <Stack.Screen name="workouts/tracking/[planId]" options={{ title: "Workout" }} />
            <Stack.Screen name="progress/session/[sessionId]" options={{ title: "Session" }} />
          </Stack>
          <DialogHost />
          <ToastHost />
          <StatusBar style="auto" />
        </ThemeProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
