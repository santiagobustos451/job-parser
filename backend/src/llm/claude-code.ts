// Where the Claude Code program is on this computer. The bridge runs it and the app shows whether it was
// found. Nobody is asked about it until they choose to use their Claude plan.
import { execFile } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, delimiter, dirname, join } from 'node:path';

const WINDOWS = process.platform === 'win32';
const PROGRAM = WINDOWS ? 'claude.exe' : 'claude';

const isFile = (path: string) =>
  existsSync(path) && statSync(path).isFile() ? path : null;

/** The program in a folder. On Windows npm leaves a .cmd there, which cannot be run without a shell; the real one is below it. */
function inFolder(folder: string): string | null {
  return (
    isFile(join(folder, PROGRAM)) ??
    (WINDOWS
      ? isFile(
          join(
            folder,
            'node_modules',
            '@anthropic-ai',
            'claude-code',
            'bin',
            PROGRAM,
          ),
        )
      : null)
  );
}

/** The program: where the person said it is, else the usual folders, else the PATH. Null when it is nowhere. */
export function findClaude(saved: string | null): string | null {
  if (process.env.CLAUDE_BIN) return isFile(process.env.CLAUDE_BIN);
  if (saved && isFile(saved)) return saved;
  const folders = [
    ...(WINDOWS && process.env.APPDATA
      ? [join(process.env.APPDATA, 'npm')]
      : []),
    // Claude Code's own installer. A program started from a menu may not have it in its PATH.
    join(homedir(), '.local', 'bin'),
    ...(process.env.PATH ?? '').split(delimiter).filter(Boolean),
  ];
  for (const folder of folders) {
    const found = inFolder(folder);
    if (found) return found;
  }
  return null;
}

/** The program a person pointed at: the file itself, the npm .cmd beside it, or the folder it is in. Null when it is not there. */
export function claudeAt(typed: string): string | null {
  // "Copy as path" in Windows puts quotes around it.
  const path = typed.trim().replace(/^"(.*)"$/, '$1');
  if (!path || !existsSync(path)) return null;
  if (statSync(path).isDirectory()) return inFolder(path);
  // Only a program with this name is ever run.
  if (basename(path).toLowerCase() === PROGRAM) return path;
  return /^claude(\.cmd|\.ps1)?$/i.test(basename(path))
    ? inFolder(dirname(path))
    : null;
}

/** Whether the program answers as Claude Code. Asks only for its version, so no AI is used. */
export function isClaudeCode(path: string): Promise<boolean> {
  return new Promise((resolve) => {
    execFile(
      path,
      ['--version'],
      { timeout: 20_000, windowsHide: true },
      (error, out) => resolve(!error && /claude code/i.test(out)),
    );
  });
}
