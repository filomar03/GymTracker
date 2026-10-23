import { openDatabaseSync, SQLiteDatabase } from "expo-sqlite";
import { schemaStatements } from "./schema";

const DB_NAME = "gymtracker.db";

let db: SQLiteDatabase | null = null;

/**
 * Open (or reuse) the local SQLite database. Runs the idempotent schema
 * migration on first use so all tables exist before any query.
 */
export function getDb(): SQLiteDatabase {
  if (db) return db;
  db = openDatabaseSync(DB_NAME);
  // Enforce referential integrity for this connection.
  db.runSync("PRAGMA foreign_keys = ON");
  // Migrate the schema (idempotent).
  for (const stmt of schemaStatements()) {
    db.runSync(stmt);
  }
  return db;
}

type Params = (string | number | null)[];

/**
 * Execute a write statement (INSERT/UPDATE/DELETE/PRAGMA) with optional
 * positional parameters. Returns the last inserted row ID (0 for non-INSERT).
 */
export function run(sql: string, params: Params = []): number {
  const result = getDb().runSync(sql, params);
  return result.lastInsertRowId;
}

/**
 * Execute a query and return all rows as `T`.
 */
export function all<T>(sql: string, params: Params = []): T[] {
  return getDb().getAllSync<T>(sql, params);
}

/**
 * Execute a query and return the first row as `T`, or null if none.
 */
export function get<T>(sql: string, params: Params = []): T | null {
  return getDb().getFirstSync<T>(sql, params);
}
