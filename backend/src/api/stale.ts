// Tells the pages when the code on disk is newer than what this process loaded,
// so they can ask the user to restart the app after an update.
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** When the newest source file under `dir` last changed (tests do not count). */
export function newestChange(dir: string): number {
  let newest = 0;
  for (const entry of readdirSync(dir, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (
      !entry.isFile() ||
      !/\.(ts|sql)$/.test(entry.name) ||
      entry.name.endsWith('.test.ts')
    ) {
      continue;
    }
    const changed = statSync(join(entry.parentPath, entry.name)).mtimeMs;
    if (changed > newest) newest = changed;
  }
  return newest;
}

const SRC = join(import.meta.dirname, '..');
const loaded = newestChange(SRC);
let last = { at: 0, stale: false };

/** True once a source file has changed since the app started. Looked up at most twice a minute. */
export function restartNeeded(): boolean {
  if (Date.now() - last.at > 30_000) {
    last = { at: Date.now(), stale: newestChange(SRC) > loaded };
  }
  return last.stale;
}
