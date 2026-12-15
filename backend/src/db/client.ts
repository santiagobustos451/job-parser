import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';

export const DB_PATH =
  process.env.JOB_PARSER_DB ??
  join(import.meta.dirname, '..', '..', 'data', 'jobs.db');

let _db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (!_db) {
    _db = new DatabaseSync(DB_PATH);
    _db.exec('PRAGMA journal_mode = WAL');
  }
  return _db;
}

/** Run `fn` inside a transaction; rolls back if it throws. */
export function transaction<T>(fn: () => T): T {
  const db = getDb();
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function close(): void {
  if (_db) {
    _db.close();
    _db = null;
  }
}
