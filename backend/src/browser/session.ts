// The ONLY file that imports playwright-core. Sources get a BrowserSession and a Page, nothing else.
import { dirname, join } from 'node:path';
import type { BrowserContext, Page } from 'playwright-core';
import { DB_PATH } from '../db/client.ts';
import { getSettings } from '../db/repos/settings.ts';
import { findChromium } from './chromium.ts';
import { listScreens, pickScreen } from './screens.ts';

export type { Page } from 'playwright-core';

export type BrowserAvailability =
  { ok: true; executablePath: string } | { ok: false; reason: string };

export type BrowserSession = {
  /** The shared tab. Launches the window on first use. Sources navigate it; they must not close it. */
  getPage(): Promise<Page>;
  /** Shows the window to the user (optionally at `url`) and keeps it open until they close it. */
  open(url?: string): Promise<void>;
  /** Resolves when the window is closed. Resolves immediately if none is open. */
  whenClosed(): Promise<void>;
  close(): Promise<void>;
};

/** Persistent profile next to the database: cookies and consents survive between runs. */
const PROFILE_DIR = join(dirname(DB_PATH), 'browser-profile');
const WINDOW_MARGIN = 40;

let context: BrowserContext | null = null;
let launching: Promise<BrowserContext> | null = null;
let closed: Promise<void> | null = null;
/** True when the user asked for the window (open()); searches then leave it alone. */
let pinned = false;

export async function browserAvailability(): Promise<BrowserAvailability> {
  try {
    await import('playwright-core');
  } catch {
    return { ok: false, reason: 'playwright-core is not installed' };
  }
  const override = getSettings().browser.executablePath;
  const executablePath = findChromium(override);
  if (!executablePath) {
    return {
      ok: false,
      reason: override
        ? `No browser found at ${override}`
        : 'No Chromium or Chrome found. Install one or set its path in settings',
    };
  }
  return { ok: true, executablePath };
}

async function launch(): Promise<BrowserContext> {
  const availability = await browserAvailability();
  if (!availability.ok) {
    throw new Error(availability.reason);
  }
  const { chromium } = await import('playwright-core');
  const screen = pickScreen(await listScreens(), getSettings().browser.screen);
  const args = screen
    ? [
        `--window-position=${screen.x + WINDOW_MARGIN},${screen.y + WINDOW_MARGIN}`,
        `--window-size=${screen.width - 2 * WINDOW_MARGIN},${screen.height - 3 * WINDOW_MARGIN}`,
      ]
    : [];
  const created = await chromium.launchPersistentContext(PROFILE_DIR, {
    executablePath: availability.executablePath,
    headless: false,
    viewport: null,
    locale: 'es-AR',
    args,
  });
  closed = new Promise((resolve) => {
    created.once('close', () => {
      if (context === created) {
        context = null;
        pinned = false;
      }
      resolve();
    });
  });
  return created;
}

async function ensureContext(): Promise<BrowserContext> {
  if (context) {
    return context;
  }
  launching ??= launch().finally(() => {
    launching = null;
  });
  context = await launching;
  return context;
}

export const browserSession: BrowserSession = {
  async getPage() {
    const ctx = await ensureContext();
    return ctx.pages()[0] ?? (await ctx.newPage());
  },
  async open(url) {
    const page = await this.getPage();
    pinned = true;
    if (url) {
      await page.goto(url);
    }
    await page.bringToFront();
  },
  whenClosed: () => closed ?? Promise.resolve(),
  async close() {
    await context?.close();
  },
};

/**
 * Opens a page in a tab of its own in the shared window and returns its HTML
 * once it stops growing and `ready` accepts it (or after `timeoutMs`, whatever is there by then).
 * Works beside a running search; closes the window if nothing else uses it.
 */
export async function readRenderedPage(
  url: string,
  ready: (html: string) => boolean,
  timeoutMs = 25_000,
): Promise<{ html: string; url: string }> {
  const opened = context === null;
  const ctx = await ensureContext();
  const page = await ctx.newPage();
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
    const until = Date.now() + timeoutMs;
    let html = '';
    let settled = false;
    while (!settled && Date.now() < until) {
      await page.waitForTimeout(700);
      const before = html;
      // Content is not readable in the middle of a redirect.
      html = await page.content().catch(() => before);
      // Still growing: the part that matters may be on its way.
      settled = Math.abs(html.length - before.length) < 500 && ready(html);
    }
    return { html, url: page.url() };
  } finally {
    await page.close().catch(() => undefined);
    const idle = ctx.pages().every((p) => p.url() === 'about:blank');
    if (opened && idle) await releaseBrowser();
  }
}

/** Prints a page to PDF in a separate hidden browser, with scripts and network off. */
export async function htmlToPdf(html: string): Promise<Uint8Array> {
  const availability = await browserAvailability();
  if (!availability.ok) {
    throw new Error(`PDFs need a browser: ${availability.reason}`);
  }
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch({
    executablePath: availability.executablePath,
    headless: true,
  });
  try {
    const printer = await browser.newContext({
      javaScriptEnabled: false,
      offline: true,
    });
    const page = await printer.newPage();
    await page.setContent(html);
    return await page.pdf({ preferCSSPageSize: true });
  } finally {
    await browser.close();
  }
}

/** Called when a search ends: closes the window unless the user asked to keep it. */
export async function releaseBrowser(): Promise<void> {
  if (context && !pinned && !getSettings().browser.keepOpen) {
    await browserSession.close();
  }
}
