/**
 * Database helpers shared by service and screen tests (design D3, D5, D6).
 */
import { SCHEMA } from "@/db/schema";

import { __clearNanBinds, __failReads, __nanBinds, __resetDatabase, openDatabaseSync } from "./sqlite/expo-sqlite";

export const TABLES = [
  "WorkoutPlan",
  "Exercise",
  "WorkoutExercise",
  "Session",
  "SessionExercise",
  "SessionSet",
] as const;

export type TableName = (typeof TABLES)[number];
export type Row = Record<string, string | number | null>;
export type Snapshot = Record<TableName, Row[]>;

let nanBindsAllowed = false;

/** A fresh, empty database built from the app's own schema, with foreign keys on. */
export function resetDb(): void {
  __resetDatabase(`PRAGMA foreign_keys = ON; ${SCHEMA}`);
}

/** Runs one statement directly on the test database and returns its rows. */
export function sql<T = Row>(text: string, params: unknown[] = []): T[] {
  return openDatabaseSync("").getAllSync<T>(text, params);
}

/** Every row of the six tables, ordered by id. */
export function snapshotDb(): Snapshot {
  return Object.fromEntries(TABLES.map((table) => [table, sql(`SELECT * FROM ${table} ORDER BY id`)])) as Snapshot;
}

/**
 * Expects `fn` (sync or async) to throw, with `message` when given, and the
 * database to be exactly as before. Returns the error.
 */
export async function expectRejectedUnchanged(
  fn: () => unknown,
  message?: string | RegExp,
): Promise<Error> {
  const before = snapshotDb();
  let caught: unknown;
  let threw = false;
  try {
    await fn();
  } catch (error) {
    threw = true;
    caught = error;
  }
  if (!threw) throw new Error("Expected the call to be rejected, but it returned");
  const error = caught as Error;
  if (typeof message === "string") expect(error.message).toBe(message);
  else if (message) expect(error.message).toMatch(message);
  expect(snapshotDb()).toEqual(before);
  return error;
}

let triggerCount = 0;

/**
 * Makes matching writes on `table` fail inside whatever transaction issues
 * them, with a TEMP trigger (`whenSql` may read `NEW` / `OLD`). Returns a
 * function that removes the trigger.
 */
export function failOn(table: TableName, operation: "INSERT" | "UPDATE" | "DELETE", whenSql?: string): () => void {
  const name = `injected_failure_${++triggerCount}`;
  const when = whenSql ? `WHEN ${whenSql}` : "";
  sql(
    `CREATE TEMP TRIGGER ${name} BEFORE ${operation} ON main.${table} ${when}
     BEGIN SELECT RAISE(ABORT, 'injected'); END`,
  );
  return () => {
    sql(`DROP TRIGGER temp.${name}`);
  };
}

/**
 * Makes reads whose SQL matches `pattern` throw until the returned function
 * runs. Triggers (`failOn`) cannot see a read.
 */
export function failReads(pattern: RegExp): () => void {
  __failReads(pattern);
  return () => __failReads(null);
}

export interface AuditEntry {
  table: TableName;
  operation: "INSERT" | "UPDATE" | "DELETE";
  rowId: number;
  /** Columns whose value changed (UPDATE only). A rewrite of the same value lists none. */
  changed: string[];
}

export interface WriteLog {
  /** Every write since `recordWrites` or the last `clear`, in order. */
  writes(): AuditEntry[];
  clear(): void;
}

/** Logs every write on the six tables through TEMP triggers. */
export function recordWrites(): WriteLog {
  sql(`CREATE TEMP TABLE IF NOT EXISTS _audit (seq INTEGER PRIMARY KEY, tbl TEXT, op TEXT, row_id INTEGER, changed TEXT)`);
  for (const table of TABLES) {
    const columns = sql<{ name: string }>(`PRAGMA main.table_info(${table})`).map((column) => column.name);
    const changed = columns
      .map((column) => `CASE WHEN OLD.${column} IS NOT NEW.${column} THEN '${column},' ELSE '' END`)
      .join(" || ");
    sql(`CREATE TEMP TRIGGER IF NOT EXISTS audit_i_${table} AFTER INSERT ON main.${table}
         BEGIN INSERT INTO _audit (tbl, op, row_id, changed) VALUES ('${table}', 'INSERT', NEW.id, ''); END`);
    sql(`CREATE TEMP TRIGGER IF NOT EXISTS audit_u_${table} AFTER UPDATE ON main.${table}
         BEGIN INSERT INTO _audit (tbl, op, row_id, changed) VALUES ('${table}', 'UPDATE', NEW.id, ${changed}); END`);
    sql(`CREATE TEMP TRIGGER IF NOT EXISTS audit_d_${table} AFTER DELETE ON main.${table}
         BEGIN INSERT INTO _audit (tbl, op, row_id, changed) VALUES ('${table}', 'DELETE', OLD.id, ''); END`);
  }
  return {
    writes: () =>
      sql<{ tbl: TableName; op: AuditEntry["operation"]; row_id: number; changed: string }>(
        "SELECT tbl, op, row_id, changed FROM _audit ORDER BY seq",
      ).map((row) => ({
        table: row.tbl,
        operation: row.op,
        rowId: row.row_id,
        changed: row.changed.split(",").filter((column) => column !== ""),
      })),
    clear: () => {
      sql("DELETE FROM _audit");
    },
  };
}

/** Lets this test bind `NaN`. Reserved for malformed-id tests (SG-11). */
export function allowNaNBind(): void {
  nanBindsAllowed = true;
}

export function resetNaNBinds(): void {
  nanBindsAllowed = false;
  __clearNanBinds();
}

/** Throws when a `NaN` was bound and the test did not allow it. */
export function assertNoUnexpectedNaNBind(): void {
  const binds = __nanBinds();
  if (nanBindsAllowed || binds.length === 0) return;
  const list = binds.map((bind) => `parameter ${bind.index} of "${bind.sql.trim()}"`).join("; ");
  throw new Error(`Strict bind: NaN was bound as NULL: ${list}. Call allowNaNBind() if this is intended.`);
}
