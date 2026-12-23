import { backup } from 'node:sqlite';
import { mkdir, readdir, rename, rm } from 'node:fs/promises';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { DB_PATH, getDb } from './client.ts';
import { getLastBackup, getSettings, setLastBackup } from './repos/settings.ts';

/** Backups made on their own: at most one in this many hours. */
export const BACKUP_EVERY_HOURS = 20;
const NAME = /^jobs-\d{4}-\d{2}-\d{2}-\d{4}\.db$/;

function stamp(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}-${two(date.getHours())}${two(date.getMinutes())}`;
}

/** Checks a backup folder: an absolute path outside the database's own folder. Empty is allowed (no backups). */
export function checkBackupFolder(folder: string): string {
  const clean = folder.trim();
  if (!clean) return '';
  if (!isAbsolute(clean)) {
    throw new Error(
      'The backup folder must be a full path, like D:\\Backups\\jobs or /media/disk/jobs',
    );
  }
  if (resolve(clean) === resolve(dirname(DB_PATH))) {
    throw new Error(
      'Pick a folder other than the app’s own data folder, ideally on another drive',
    );
  }
  return clean;
}

/**
 * Copies the database into `folder` as jobs-<date>-<time>.db, consistent even while the app writes,
 * then removes the oldest copies beyond `keep`. Only files named like that are ever removed.
 */
export async function backupDatabase(
  folder: string,
  keep: number,
  now = new Date(),
): Promise<string> {
  const target = checkBackupFolder(folder);
  if (!target) throw new Error('Choose a backup folder first');
  try {
    await mkdir(target, { recursive: true });
  } catch {
    throw new Error(`Can't reach ${target}. Is the drive connected?`);
  }
  const name = `jobs-${stamp(now)}.db`;
  const file = join(target, name);
  const part = `${file}.part`;
  await rm(part, { force: true });
  await backup(getDb(), part);
  await rename(part, file);
  const copies = (await readdir(target)).filter((f) => NAME.test(f)).sort();
  for (const old of copies.slice(0, Math.max(0, copies.length - keep))) {
    await rm(join(target, old), { force: true });
  }
  return file;
}

/** Backs up now with the saved settings, and records the result. Throws when it fails. */
export async function backupNow(at = new Date()): Promise<string> {
  const { folder, keep } = getSettings().backup;
  try {
    const file = await backupDatabase(folder, keep, at);
    setLastBackup({ at: at.toISOString(), file, error: null });
    console.log(`Database backed up to ${file}`);
    return file;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setLastBackup({ at: at.toISOString(), file: null, error: message });
    console.error(`The database backup failed: ${message}`);
    throw error;
  }
}

/** After a search: backs up when a folder is set and the last copy is old enough. Never throws. */
export async function backupIfDue(now = new Date()): Promise<void> {
  if (!getSettings().backup.folder) return;
  const last = getLastBackup();
  if (
    last?.file &&
    now.getTime() - Date.parse(last.at) < BACKUP_EVERY_HOURS * 3600_000
  )
    return;
  try {
    await backupNow(now);
  } catch {
    // Recorded and logged by backupNow; the search itself went fine.
  }
}
