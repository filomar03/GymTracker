import { openDatabaseSync, SQLiteDatabase } from "expo-sqlite";
import { SCHEMA, UPGRADES } from "./schema";

const DB_NAME = "gymtracker.db";

let db: SQLiteDatabase | null = null;

/**
 * Open (or reuse) the local SQLite database. Runs the idempotent schema
 * migration on first use so all tables exist before any query.
 */
export function getDb(): SQLiteDatabase {
  if (db) return db;
  db = openDatabaseSync(DB_NAME);
  // Enforce referential integrity for this connection, then migrate.
  db.execSync(`PRAGMA foreign_keys = ON; ${SCHEMA}`);
  upgradeSchema(db);
  return db;
}

/**
 * Bring a database created by an older schema up to date (`UPGRADES`, in
 * order), keeping its data. Idempotent: an upgrade whose column already
 * exists is skipped.
 */
export function upgradeSchema(database: SQLiteDatabase): void {
  for (const upgrade of UPGRADES) {
    if (database.getFirstSync<{ n: number }>(upgrade.needed)?.n === 0) database.execSync(upgrade.sql);
  }
}

export type Value = string | number | null;
type Params = Value[];

/**
 * Execute a write statement (INSERT/UPDATE/DELETE/PRAGMA) with optional
 * positional parameters. Returns the connection's last inserted row ID (after
 * an UPDATE or DELETE, that of the previous INSERT).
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

/** Number of `transaction` calls currently open (0 = autocommit). */
let transactionDepth = 0;

/**
 * Run `fn` atomically: every statement it issues (through `run`/`all`/`get` or
 * the `db` argument) commits together, or rolls back together if `fn` throws,
 * in which case the error is rethrown. Returns whatever `fn` returns.
 *
 * `fn` MUST be synchronous: `withTransactionSync` commits as soon as it
 * returns, so a Promise-returning callback is rejected (and rolled back).
 *
 * SQLite cannot nest `BEGIN`, so a call made while a transaction is already
 * open (a service operation composed of other transactional operations) joins
 * the enclosing transaction; the outermost call owns the commit/rollback.
 */
export function transaction<T>(fn: (db: SQLiteDatabase) => T): T {
  const database = getDb();
  if (transactionDepth > 0) return fn(database);

  let result!: T;
  transactionDepth++;
  try {
    database.withTransactionSync(() => {
      result = fn(database);
      if (typeof (result as { then?: unknown } | null)?.then === "function") {
        throw new Error("transaction(): the callback must be synchronous");
      }
    });
  } finally {
    transactionDepth--;
  }
  return result;
}
