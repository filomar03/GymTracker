import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SQLite from 'expo-sqlite';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { initializeWorkoutsDatabase } from '@/lib/workouts';

SplashScreen.preventAutoHideAsync();

async function initializeDatabase(db: SQLite.SQLiteDatabase) {
  await initializeWorkoutsDatabase(db);
}

export default function TabLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <SQLite.SQLiteProvider databaseName="gymtracker.db" onInit={initializeDatabase}>
        <AnimatedSplashOverlay />
        <AppTabs />
      </SQLite.SQLiteProvider>
    </ThemeProvider>
  );
}
