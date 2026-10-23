import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';

SplashScreen.preventAutoHideAsync();

// Root stack layout. The (tabs) group provides the top-level navbar
// (Workouts | Progress); detail routes are pushed here.
export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <Stack>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="workouts/create" />
        <Stack.Screen name="workouts/view/[programId]" />
        <Stack.Screen name="workouts/edit/[programId]" />
        <Stack.Screen name="workouts/tracking/[programId]" />
        <Stack.Screen name="progress/session/[sessionId]" />
      </Stack>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
