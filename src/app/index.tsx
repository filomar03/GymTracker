import { useSQLiteContext } from 'expo-sqlite';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCallback, useEffect, useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { addWorkout, deleteWorkout, getWorkouts, type Workout } from '@/lib/workouts';

export default function HomeScreen() {
  const db = useSQLiteContext();

  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [exercise, setExercise] = useState('');
  const [sets, setSets] = useState('3');
  const [reps, setReps] = useState('10');
  const [weightKg, setWeightKg] = useState('20');

  const refresh = useCallback(async () => {
    setWorkouts(await getWorkouts(db));
  }, [db]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot initial load, setState happens after the await
    void refresh();
  }, [refresh]);

  const handleAdd = async () => {
    const name = exercise.trim();
    const setsNum = parseInt(sets, 10);
    const repsNum = parseInt(reps, 10);
    const weightNum = parseFloat(weightKg);
    if (!name || !(setsNum > 0) || !(repsNum > 0) || !(weightNum >= 0)) {
      return;
    }
    await addWorkout(db, { exercise: name, sets: setsNum, reps: repsNum, weightKg: weightNum });
    setExercise('');
    await refresh();
  };

  const handleDelete = async (id: number) => {
    await deleteWorkout(db, id);
    await refresh();
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedText type="title" style={styles.title}>
          GymTracker
        </ThemedText>
        <ThemedText type="small">
          Log a set — stored locally in SQLite (<ThemedText type="code">gymtracker.db</ThemedText>)
        </ThemedText>

        <ThemedView type="backgroundElement" style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="Exercise (e.g. Bench Press)"
            value={exercise}
            onChangeText={setExercise}
          />
          <View style={styles.row}>
            <TextInput
              style={styles.input}
              placeholder="Sets"
              keyboardType="number-pad"
              value={sets}
              onChangeText={setSets}
            />
            <TextInput
              style={styles.input}
              placeholder="Reps"
              keyboardType="number-pad"
              value={reps}
              onChangeText={setReps}
            />
            <TextInput
              style={styles.input}
              placeholder="kg"
              keyboardType="decimal-pad"
              value={weightKg}
              onChangeText={setWeightKg}
            />
          </View>
          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
            onPress={() => void handleAdd()}>
            <ThemedText type="smallBold" style={{ color: '#ffffff' }}>
              Log workout
            </ThemedText>
          </Pressable>
        </ThemedView>

        <FlatList
          data={workouts}
          keyExtractor={(item) => String(item.id)}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={<ThemedText type="small">No workouts logged yet.</ThemedText>}
          renderItem={({ item }) => (
            <ThemedView type="backgroundElement" style={styles.workoutRow}>
              <View style={styles.workoutInfo}>
                <ThemedText type="smallBold">{item.exercise}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {item.sets}×{item.reps} @ {item.weightKg} kg · {item.createdAt}
                </ThemedText>
              </View>
              <Pressable
                style={({ pressed }) => [styles.deleteButton, pressed && styles.buttonPressed]}
                onPress={() => void handleDelete(item.id)}
                accessibilityLabel={`Delete ${item.exercise}`}>
                <ThemedText type="smallBold" style={{ color: '#ff3b30' }}>
                  ✕
                </ThemedText>
              </Pressable>
            </ThemedView>
          )}
        />
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const accent = '#208AEF';

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.three,
  },
  title: {
    textAlign: 'center',
  },
  form: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderColor: '#8E8E93',
    paddingHorizontal: Spacing.two,
    fontSize: 16,
  },
  button: {
    height: 44,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: accent,
  },
  buttonPressed: {
    opacity: 0.8,
  },
  list: {
    flex: 1,
  },
  listContent: {
    gap: Spacing.two,
    paddingBottom: Spacing.three,
  },
  workoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  workoutInfo: {
    flex: 1,
    gap: 2,
  },
  deleteButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
