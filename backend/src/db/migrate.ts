import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { DB_PATH } from './client.ts';

const MIGRATIONS_DIR = join(import.meta.dirname, 'migrations');
const MIGRATION_TABLE = 'schema_migrations';

/**
 * Run pending migrations against the given database path.
 * Returns the number of migrations applied.
 */
export async function runMigrations(dbPath: string): Promise<number> {
  mkdirSync(dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL');

  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS ${MIGRATION_TABLE} (
        filename TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `);

    const migrationFiles = await discoverMigrations(MIGRATIONS_DIR);
    const applied = getAppliedMigrations(db);

    let appliedCount = 0;

    for (const file of migrationFiles) {
      if (applied.has(file)) {
        continue;
      }

      const sql = await readFile(join(MIGRATIONS_DIR, file), 'utf-8');
      console.log(`Applying migration: ${file}`);

      db.exec('BEGIN');
      try {
        db.exec(sql);
        db.prepare(`INSERT INTO ${MIGRATION_TABLE} (filename) VALUES (?)`).run(
          file,
        );
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      appliedCount++;
    }

    console.log(`Migrations complete: ${appliedCount} applied`);
    return appliedCount;
  } finally {
    db.close();
  }
}

async function discoverMigrations(dir: string): Promise<string[]> {
  const entries = await readdir(dir);
  return entries.filter((f) => f.endsWith('.sql')).sort();
}

function getAppliedMigrations(db: DatabaseSync): Set<string> {
  const rows = db.prepare(`SELECT filename FROM ${MIGRATION_TABLE}`).all() as {
    filename: string;
  }[];
  return new Set(rows.map((r) => r.filename));
}

// CLI entry point
if (import.meta.main) {
  runMigrations(DB_PATH).catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
}
