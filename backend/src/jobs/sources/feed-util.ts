// Shared bits for sources that read public JSON APIs and feeds with fetch.
import type { SourceContext } from '../source.ts';
import { htmlToText } from './linkedin-parse.ts';

export { htmlToText };

export const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export type FeedOptions = {
  fetchImpl?: typeof fetch;
  now?: () => number;
};

/** GET a URL as text; throws with the status on anything but 2xx. */
export async function getText(
  url: string,
  fetchImpl: typeof fetch = fetch,
  init: RequestInit = {},
): Promise<string> {
  const res = await fetchImpl(url, {
    ...init,
    headers: {
      'User-Agent': BROWSER_UA,
      Accept: 'application/json, application/rss+xml, text/xml, */*',
      ...(init.headers as Record<string, string> | undefined),
    },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.text();
}

export async function getJson<T>(
  url: string,
  fetchImpl: typeof fetch = fetch,
): Promise<T> {
  return JSON.parse(await getText(url, fetchImpl)) as T;
}

/** True when the date is unknown or within the run's freshness window. */
export function isFresh(
  date: string | null,
  ctx: SourceContext,
  now: number,
): boolean {
  if (!date) return true;
  const time = Date.parse(date);
  return (
    Number.isNaN(time) || now - time <= ctx.settings.hoursOld * 3600 * 1000
  );
}

/** True when some target may want this title (or nobody said). */
export function wantsTitle(title: string, ctx: SourceContext): boolean {
  return ctx.acceptTitle ? ctx.acceptTitle(title) : true;
}

/** ISO date (yyyy-mm-dd) of a time, or null. */
export function isoDate(
  value: number | string | null | undefined,
): string | null {
  if (value === null || value === undefined || value === '') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

export const ISO_COUNTRY: Record<string, string> = {
  argentina: 'AR',
  chile: 'CL',
  uruguay: 'UY',
  mexico: 'MX',
  méxico: 'MX',
  colombia: 'CO',
  peru: 'PE',
  perú: 'PE',
  brazil: 'BR',
  brasil: 'BR',
  spain: 'ES',
  españa: 'ES',
  italy: 'IT',
  germany: 'DE',
};

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
