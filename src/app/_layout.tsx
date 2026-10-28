import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/splash-overlay';
import { DialogHost } from '@/components/dialog';

SplashScreen.preventAutoHideAsync();

// Root stack layout. The (tabs) group provides the top-level navbar
// (Workouts | Progress); detail routes are pushed here.
export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    // GestureHandlerRootView is required by the GestureDetector rows of the
    // create screen's drag-to-reorder list.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <AnimatedSplashOverlay />
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="workouts/create" options={{ title: "New plan" }} />
          <Stack.Screen name="workouts/view/[programId]" options={{ title: "Plan" }} />
          <Stack.Screen name="workouts/edit/[programId]" options={{ title: "Edit plan" }} />
          <Stack.Screen name="workouts/tracking/[programId]" options={{ title: "Workout" }} />
          <Stack.Screen name="progress/session/[sessionId]" options={{ title: "Session" }} />
        </Stack>
        <DialogHost />
        <StatusBar style="auto" />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
