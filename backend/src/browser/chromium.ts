import { existsSync } from 'node:fs';

const CANDIDATES: Record<string, string[]> = {
  linux: [
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/snap/bin/chromium',
  ],
  darwin: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ],
  win32: [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ],
};

/**
 * Path of an installed Chromium/Chrome, or null. A configured override is used
 * as is and never silently replaced by a guess.
 */
export function findChromium(
  override: string | null,
  exists: (path: string) => boolean = existsSync,
  platform: string = process.platform,
): string | null {
  if (override) {
    return exists(override) ? override : null;
  }
  return (CANDIDATES[platform] ?? []).find(exists) ?? null;
}
