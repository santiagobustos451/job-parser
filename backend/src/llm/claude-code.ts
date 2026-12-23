// Where the Claude Code program is on this computer. The bridge runs it and the app shows whether it was
// found. Nobody is asked about it until they choose to use their Claude plan.
import { execFile, spawn } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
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

/** A model Claude Code offers. `newest`: a family name ("sonnet") that moves to each new version by itself. */
export type ClaudeModel = {
  id: string;
  name: string;
  description: string;
  newest: boolean;
};

/** The models in Claude Code's answer to "initialize", or null while the output does not hold it yet. */
export function modelsIn(output: string): ClaudeModel[] | null {
  for (const line of output.split('\n')) {
    if (!line.includes('"control_response"')) continue;
    let models: unknown;
    try {
      models = JSON.parse(line)?.response?.response?.models;
    } catch {
      continue; // Half a line: the rest is still coming.
    }
    if (!Array.isArray(models)) continue;
    return (models as Record<string, unknown>[])
      .filter((m) => typeof m?.value === 'string' && m.value !== 'default')
      .map((m) => ({
        id: m.value as string,
        name: String(m.displayName ?? m.value),
        description: String(m.description ?? ''),
        newest: !(m.value as string).startsWith('claude-'),
      }));
  }
  return null;
}

/** Asks Claude Code which models the signed-in plan has. Nothing is sent to a model. */
function askModels(path: string): Promise<ClaudeModel[]> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      path,
      [
        '-p',
        '--input-format',
        'stream-json',
        '--output-format',
        'stream-json',
        '--verbose',
        '--tools',
        '',
        '--strict-mcp-config',
        '--setting-sources',
        '',
        '--no-session-persistence',
      ],
      {
        cwd: tmpdir(),
        stdio: ['pipe', 'pipe', 'ignore'],
        windowsHide: true,
        timeout: 20_000,
      },
    );
    let out = '';
    child.stdout.on('data', (chunk) => {
      out += chunk;
      const models = modelsIn(out);
      if (!models) return;
      resolve(models);
      child.kill();
    });
    child.stdin.on('error', () => {}); // It ended early: "close" below says so.
    child.on('error', reject);
    child.on('close', () =>
      reject(new Error('Claude Code did not say which models it has')),
    );
    child.stdin.write(
      `${JSON.stringify({ type: 'control_request', request_id: 'models', request: { subtype: 'initialize' } })}\n`,
    );
  });
}

const KEEP_MODELS_MS = 10 * 60 * 1000;
let lastModels: { key: string; at: number; models: ClaudeModel[] } | null =
  null;

/** The models of the program at `path`, asked again after ten minutes or once the program was updated. */
export async function claudeModels(path: string): Promise<ClaudeModel[]> {
  const key = `${path} ${statSync(path).mtimeMs}`;
  if (lastModels?.key === key && Date.now() - lastModels.at < KEEP_MODELS_MS) {
    return lastModels.models;
  }
  const models = await askModels(path);
  lastModels = { key, at: Date.now(), models };
  return models;
}

/** Runs Claude Code's own update. Resolves with what it said; rejects with that when it failed. */
export function updateClaude(path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      path,
      ['update'],
      { cwd: tmpdir(), timeout: 5 * 60 * 1000, windowsHide: true },
      (error, out, err) => {
        lastModels = null;
        const said = `${out}\n${err}`
          .replace(/\x1b\[[0-9;]*m/g, '')
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .join(' ')
          .slice(0, 500);
        if (error) reject(new Error(said || error.message));
        else resolve(said);
      },
    );
  });
}
