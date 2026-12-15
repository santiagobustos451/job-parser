import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

export type Screen = {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  primary: boolean;
};

export type ScreenPreference = 'secondary' | 'primary' | number;

/** Parses `xrandr --query`. Outputs that are connected but switched off have no geometry and are skipped. */
export function parseXrandr(text: string): Screen[] {
  const screens: Omit<Screen, 'index'>[] = [];
  for (const line of text.split('\n')) {
    const match =
      /^\S+ connected (primary )?(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/.exec(line);
    if (match) {
      screens.push({
        primary: match[1] !== undefined,
        width: Number(match[2]),
        height: Number(match[3]),
        x: Number(match[4]),
        y: Number(match[5]),
      });
    }
  }
  return screens.map((screen, index) => ({ index, ...screen }));
}

/** Linux/X11 only for now. Returns [] when displays cannot be detected. */
export async function listScreens(): Promise<Screen[]> {
  if (process.platform !== 'linux') {
    return [];
  }
  try {
    const { stdout } = await run('xrandr', ['--query'], { timeout: 3000 });
    return parseXrandr(stdout);
  } catch {
    return [];
  }
}

/** 'secondary' is the first non-primary display, falling back to the primary one. */
export function pickScreen(
  screens: Screen[],
  preference: ScreenPreference,
): Screen | null {
  if (screens.length === 0) {
    return null;
  }
  const primary = screens.find((s) => s.primary) ?? (screens[0] as Screen);
  if (typeof preference === 'number') {
    return screens[preference] ?? primary;
  }
  if (preference === 'primary') {
    return primary;
  }
  return screens.find((s) => s !== primary) ?? primary;
}
