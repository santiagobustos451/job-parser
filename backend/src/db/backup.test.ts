import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { before, test } from 'node:test';

process.env.JOB_PARSER_DB = join(
  mkdtempSync(join(tmpdir(), 'jp-test-')),
  'test.db',
);

let db: typeof import('./client.ts');
let backup: typeof import('./backup.ts');
let settings: typeof import('./repos/settings.ts');

before(async () => {
  db = await import('./client.ts');
  backup = await import('./backup.ts');
  settings = await import('./repos/settings.ts');
  const { runMigrations } = await import('./migrate.ts');
  await runMigrations(db.DB_PATH);
});

test('checkBackupFolder: full paths only, never the data folder', () => {
  assert.equal(backup.checkBackupFolder('  '), '');
  assert.throws(() => backup.checkBackupFolder('backups'), /full path/);
  assert.throws(
    () => backup.checkBackupFolder(dirname(db.DB_PATH)),
    /other than/,
  );
});

test('backupDatabase copies a readable database and keeps only the newest', async () => {
  const folder = join(mkdtempSync(join(tmpdir(), 'jp-backup-')), 'copies');
  settings.setPrivacySettings({ shareContactDetails: true });
  const day = (d: number) => new Date(2026, 0, d, 9, 30);
  for (const d of [1, 2, 3]) await backup.backupDatabase(folder, 2, day(d));
  // Not one of ours: never removed.
  writeFileSync(join(folder, 'notes.txt'), 'mine');
  const file = await backup.backupDatabase(folder, 2, day(4));

  assert.deepEqual(readdirSync(folder).sort(), [
    'jobs-2026-01-03-0930.db',
    'jobs-2026-01-04-0930.db',
    'notes.txt',
  ]);
  const copy = new DatabaseSync(file, { readOnly: true });
  const row = copy
    .prepare("SELECT value FROM settings WHERE key = 'privacy'")
    .get() as { value: string };
  copy.close();
  assert.deepEqual(JSON.parse(row.value), { shareContactDetails: true });
});

test('backupIfDue waits a day between copies and records failures', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'jp-due-'));
  settings.setBackupSettings({ folder, keep: 5 });
  const start = new Date(2026, 5, 1, 8, 0);
  await backup.backupIfDue(start);
  await backup.backupIfDue(new Date(2026, 5, 1, 20, 0));
  assert.equal(readdirSync(folder).length, 1);
  await backup.backupIfDue(new Date(2026, 5, 2, 9, 0));
  assert.equal(readdirSync(folder).length, 2);
  assert.ok(settings.getLastBackup()?.file);

  // A file where the folder should be: the backup fails, is recorded, and nothing throws.
  const blocked = join(folder, 'blocked');
  writeFileSync(blocked, 'x');
  settings.setBackupSettings({ folder: join(blocked, 'inside'), keep: 5 });
  await assert.rejects(backup.backupNow(), /Can't reach/);
  assert.match(settings.getLastBackup()?.error ?? '', /Can't reach/);
});
