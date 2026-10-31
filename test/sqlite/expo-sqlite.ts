/**
 * A strict stand-in for `expo-sqlite` on Node's built-in `node:sqlite` (design
 * D2). It implements exactly the sync methods `src/db/client.ts` uses, so the
 * real client and repositories run unmodified against real SQL.
 *
 * Strict binding: a string, a finite number or null passes. `undefined`,
 * `±Infinity`, a boolean or an object throws, naming the SQL and the parameter.
 * `NaN` is bound as NULL, as the native module does, and recorded: the global
 * `afterEach` fails the test unless it called `allowNaNBind()`.
 *
 * Differences from the native module that nothing here relies on:
 * - one in-memory connection, swapped per test (`__resetDatabase`), not a file
 * - no async API, prepared-statement cache, change listeners or WAL
 * - the SQLite build is Node's, not the one bundled with expo-sqlite
 */
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

export interface NaNBind {
  sql: string;
  index: number;
}

function open(): DatabaseSync {
  // Off, as on a native connection: only the app's own PRAGMA turns it on.
  return new DatabaseSync(":memory:", { enableForeignKeyConstraints: false });
}

let current = open();
let opened = 0;
const nanBinds: NaNBind[] = [];
let failingRead: RegExp | null = null;

/** A trigger can only fail a write; a read fails here. */
function checkRead(sql: string): void {
  if (failingRead?.test(sql)) throw new Error("injected");
}

function describe(value: unknown): string {
  if (value === undefined) return "undefined";
  if (typeof value === "number") return String(value);
  if (value === null) return "null";
  return typeof value === "object" ? `an object (${JSON.stringify(value)})` : `a ${typeof value} (${String(value)})`;
}

/** Throws on anything the app must never bind, and records `NaN`. */
function checked(sql: string, params: unknown[]): SQLInputValue[] {
  params.forEach((param, index) => {
    if (param === null || typeof param === "string") return;
    if (typeof param === "number") {
      if (Number.isNaN(param)) nanBinds.push({ sql, index });
      if (Number.isFinite(param) || Number.isNaN(param)) return;
    }
    throw new Error(`Strict bind: parameter ${index} of "${sql.trim()}" is ${describe(param)}`);
  });
  return params as SQLInputValue[];
}

/**
 * Runs a `node:sqlite` call. Its errors come from outside Jest's sandbox, where
 * `instanceof Error` is false, unlike the native module's; `attempt` tells them
 * apart by exactly that.
 */
function engine<T>(call: () => T): T {
  try {
    return call();
  } catch (error) {
    throw new Error((error as Error).message);
  }
}

class StrictDatabase {
  execSync(sql: string): void {
    engine(() => current.exec(sql));
  }

  runSync(sql: string, params: unknown[] = []): { lastInsertRowId: number; changes: number } {
    const bound = checked(sql, params);
    const result = engine(() => current.prepare(sql).run(...bound));
    return { lastInsertRowId: Number(result.lastInsertRowid), changes: Number(result.changes) };
  }

  getAllSync<T>(sql: string, params: unknown[] = []): T[] {
    checkRead(sql);
    const bound = checked(sql, params);
    return engine(() => current.prepare(sql).all(...bound)).map((row) => ({ ...row }) as T);
  }

  getFirstSync<T>(sql: string, params: unknown[] = []): T | null {
    checkRead(sql);
    const bound = checked(sql, params);
    const row = engine(() => current.prepare(sql).get(...bound));
    return row === undefined ? null : ({ ...row } as T);
  }

  withTransactionSync(task: () => void): void {
    try {
      this.execSync("BEGIN");
      task();
      this.execSync("COMMIT");
    } catch (error) {
      try {
        this.execSync("ROLLBACK");
      } catch {
        // SQLite may already have rolled back; keep the original error.
      }
      throw error;
    }
  }
}

const database = new StrictDatabase();

export type SQLiteDatabase = StrictDatabase;

export function openDatabaseSync(_name: string): StrictDatabase {
  opened++;
  return database;
}

/** How many times `openDatabaseSync` ran in this module instance. */
export function __openCount(): number {
  return opened;
}

/** Replaces the connection under the long-lived wrapper, so `getDb()`'s cached handle stays valid. */
export function __resetDatabase(setupSql: string): void {
  failingRead = null;
  current.close();
  current = open();
  current.exec(setupSql);
}

export function __failReads(pattern: RegExp | null): void {
  failingRead = pattern;
}

export function __nanBinds(): readonly NaNBind[] {
  return nanBinds;
}

export function __clearNanBinds(): void {
  nanBinds.length = 0;
}
