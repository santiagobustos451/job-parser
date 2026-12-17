// Packages the app for people who only want to use it: one folder with the app, its packages,
// the launcher and Node itself, as a .zip on Windows or a .tar.gz on Linux. Nothing has to be
// installed to run it.
//
//   node scripts/make-release.ts [--version 1.2.0] [--out <folder>] [--no-archive]
//
// It packages for the computer it runs on and uses the Node it runs with, so run it with the
// Node version the app should ship with. Only files that git tracks go in: no database, no
// saved CV, nothing from this computer. Developer files (tests, plans, the dev seed) stay out.
import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';

const root = join(import.meta.dirname, '..', '..');
const windows = process.platform === 'win32';

/** Tracked files that the people who use the app do not need, or must not get. */
const LEFT_OUT: RegExp[] = [
  /^backend\/src\/data\//, // the author's own CV
  /^backend\/src\/cli\/seed-dev/,
  /^backend\/src\/fixtures\.ts$/,
  /\.test\.ts$/,
  /(^|\/)__fixtures__\//,
  /^backend\/scripts\/make-/,
  /^backend\/scripts\/check-i18n\.ts$/,
  /^backend\/(\.env\.example|\.prettierrc|\.prettierignore|tsconfig\.json)$/,
  /^research\//,
  /^\.github\//,
  /^(AGENTS|PLAN|[a-z-]+-plan)\.md$/,
  /^setup\.(sh|ps1)$/, // they install packages, which come with the download
  /^\.gitignore$/,
  windows
    ? /^(start\.sh|launcher\/launcher\.py|backend\/scripts\/.*\.sh)$/
    : /^(start\.ps1|backend\/scripts\/.*\.ps1)$/,
];

function option(name: string): string | null {
  const at = process.argv.indexOf(`--${name}`);
  return at > 0 ? (process.argv[at + 1] ?? null) : null;
}

function run(program: string, args: string[], cwd: string): void {
  // npm is a .cmd file on Windows, which only a shell can start.
  execFileSync(program, args, {
    cwd,
    stdio: 'inherit',
    shell: windows && program === 'npm',
  });
}

const FIRST_STEPS = `Job matches __VERSION__

HOW TO START
${
  windows
    ? `  Open "Job matches.exe" in this folder. The first time, Windows may say it does not
  know the publisher: choose "More info", then "Run anyway".`
    : `  Run ./job-matches.sh in this folder. It opens a small window that starts the app.
  (That window needs Python 3 with GTK 3, which most desktops have. Without it the app
  starts in the terminal instead.)`
}
  Then press "Open the app". It opens in your browser and guides you through the first steps.

GOOD TO KNOW
  - Keep this folder together and where you can write to it (not inside Program Files).
    Everything you save is in backend/data inside it; nothing is sent anywhere except to
    the AI model you choose and the job boards you search.
  - To update, unpack a newer download over this folder. Your data stays.
  - To remove the app, delete this folder.
  - Some job boards are read through a browser window: have Chrome${windows ? ' or Edge' : ' or Chromium'} installed.
`;

const LINUX_START = `#!/usr/bin/env bash
# Starts Job matches: its window when this desktop can show it, the terminal otherwise.
root="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
if /usr/bin/python3 -c 'import gi; gi.require_version("Gtk", "3.0")' 2> /dev/null; then
  exec /usr/bin/python3 "$root/launcher/launcher.py"
fi
exec "$root/start.sh"
`;

function main(): void {
  const version = (option('version') ?? '').replace(/^v/, '') || 'dev';
  if (!/^[0-9A-Za-z.-]+$/.test(version))
    throw new Error(
      'The version may only hold letters, digits, dots and dashes.',
    );
  const out = option('out') ?? join(root, 'release');
  const system = `${windows ? 'windows' : process.platform}-${process.arch}`;
  const name = `job-matches-${version}-${system}`;
  const stage = join(out, name, 'job-matches');

  rmSync(join(out, name), { recursive: true, force: true });
  mkdirSync(stage, { recursive: true });

  // --- The app's own files ---
  const tracked = execFileSync('git', ['ls-files', '-z'], {
    cwd: root,
    encoding: 'utf8',
  })
    .split('\0')
    .filter(Boolean);
  let copied = 0;
  for (const file of tracked) {
    if (LEFT_OUT.some((rule) => rule.test(file))) continue;
    const from = join(root, file);
    if (!existsSync(from)) continue; // deleted here, not yet committed
    mkdirSync(dirname(join(stage, file)), { recursive: true });
    copyFileSync(from, join(stage, file));
    copied++;
  }
  console.log(`Copied ${copied} files.`);

  // --- Packages: only what the app needs to run ---
  run(
    'npm',
    ['ci', '--omit=dev', '--no-audit', '--no-fund'],
    join(stage, 'backend'),
  );

  // --- Node itself ---
  mkdirSync(join(stage, 'runtime'));
  const node = join(stage, 'runtime', windows ? 'node.exe' : 'node');
  copyFileSync(process.execPath, node);
  if (!windows) chmodSync(node, 0o755);
  writeFileSync(
    join(stage, 'runtime', 'ABOUT.txt'),
    `This is Node.js ${process.version} (https://nodejs.org), unchanged. The app runs on it.\nIts licence: https://github.com/nodejs/node/blob/${process.version}/LICENSE\n`,
  );

  // --- The launcher ---
  if (windows) {
    run(
      'powershell',
      [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        join(stage, 'launcher', 'build.ps1'),
      ],
      stage,
    );
    rmSync(join(stage, 'launcher'), { recursive: true });
  } else {
    writeFileSync(join(stage, 'job-matches.sh'), LINUX_START);
    for (const script of [
      'job-matches.sh',
      'start.sh',
      'backend/scripts/register-daily-task.sh',
    ]) {
      chmodSync(join(stage, script), 0o755);
    }
  }

  writeFileSync(
    join(stage, 'READ ME FIRST.txt'),
    FIRST_STEPS.replace('__VERSION__', version),
  );
  writeFileSync(join(stage, 'version.txt'), `${version}\n`);

  // --- One file to download ---
  if (process.argv.includes('--no-archive')) {
    console.log(`Ready: ${stage}`);
    return;
  }
  const archive = join(out, `${name}.${windows ? 'zip' : 'tar.gz'}`);
  rmSync(archive, { force: true });
  if (windows) {
    // The tar that comes with Windows writes zip files; Git's own tar does not.
    const tar = join(
      process.env.WINDIR ?? 'C:\\Windows',
      'System32',
      'tar.exe',
    );
    run(tar, ['-a', '-cf', archive, 'job-matches'], join(out, name));
  } else {
    run('tar', ['-czf', archive, 'job-matches'], join(out, name));
  }
  console.log(
    `Ready: ${archive} (${Math.round(statSync(archive).size / 1e6)} MB)`,
  );
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
