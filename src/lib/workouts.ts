import type { SQLiteDatabase } from 'expo-sqlite';

export interface Workout {
  id: number;
  exercise: string;
  sets: number;
  reps: number;
  weightKg: number;
  createdAt: string;
}

const DB_VERSION = 1;

/**
 * Initializes (and migrates) the GymTracker database.
 * Runs once per schema version; safe to call on every app start.
 */
export async function initializeWorkoutsDatabase(db: SQLiteDatabase) {
  // Connection settings must be applied outside the migration transaction.
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (version === null) {
    throw new Error('Could not read the database schema version');
  }
  if (version.user_version > DB_VERSION) {
    throw new Error('Database schema is newer than this app supports');
  }
  if (version.user_version === DB_VERSION) {
    return;
  }

  await db.withTransactionAsync(async () => {
    if (version.user_version < 1) {
      await db.execAsync(`
        CREATE TABLE workouts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          exercise TEXT NOT NULL,
          sets INTEGER NOT NULL,
          reps INTEGER NOT NULL,
          weightKg REAL NOT NULL,
          createdAt TEXT NOT NULL DEFAULT (datetime('now'))
        );
      `);
    }
    await db.execAsync(`PRAGMA user_version = ${DB_VERSION}`);
  });
}

/** Inserts a workout and returns its id. */
export async function addWorkout(
  db: SQLiteDatabase,
  input: { exercise: string; sets: number; reps: number; weightKg: number },
): Promise<number> {
  const result = await db.runAsync(
    'INSERT INTO workouts (exercise, sets, reps, weightKg) VALUES ($exercise, $sets, $reps, $weightKg)',
    {
      $exercise: input.exercise,
      $sets: input.sets,
      $reps: input.reps,
      $weightKg: input.weightKg,
    },
  );
  return result.lastInsertRowId;
}

/** Returns all workouts, most recent first. */
export async function getWorkouts(db: SQLiteDatabase): Promise<Workout[]> {
  const sql = db.sql;
  return await sql<Workout>`SELECT * FROM workouts ORDER BY createdAt DESC, id DESC`;
}

/** Deletes a workout by id. */
export async function deleteWorkout(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM workouts WHERE id = $id', { $id: id });
}
