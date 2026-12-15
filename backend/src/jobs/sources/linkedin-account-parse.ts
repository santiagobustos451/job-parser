// Pure helpers for the signed-in LinkedIn source: page URLs, page checks and card -> Job.

import type { Job } from '../types.ts';
import { jobUrl } from './linkedin-parse.ts';

const BASE = 'https://www.linkedin.com/jobs';

/** The account's "recommended for you" list. */
export const RECOMMENDED_URL = `${BASE}/collections/recommended/`;

/** A signed-in search, newest first, limited to the search window. */
export function accountSearchUrl(
  keywords: string,
  location: string,
  remote: boolean,
  hoursOld: number,
): string {
  const url = new URL(`${BASE}/search/`);
  url.searchParams.set('keywords', keywords);
  url.searchParams.set('location', location);
  url.searchParams.set('f_TPR', `r${Math.max(1, Math.round(hoursOld)) * 3600}`);
  if (remote) url.searchParams.set('f_WT', '2');
  url.searchParams.set('sortBy', 'DD');
  return url.href;
}

export type PageCheck = 'ok' | 'signed_out' | 'checkpoint';

/**
 * Where the browser ended up: still on job pages, sent to sign in, or stopped
 * by a security check ("unusual activity", verification).
 */
export function checkPage(url: string, bodyText: string): PageCheck {
  const path = new URL(url).pathname;
  if (/^\/(checkpoint|uas\/consumer-captcha)/.test(path)) return 'checkpoint';
  if (
    /unusual activity|actividad inusual|verify (that )?it'?s you|verifica que eres t[uú]|quick security check|comprobaci[oó]n de seguridad/i.test(
      bodyText.slice(0, 5000),
    )
  ) {
    return 'checkpoint';
  }
  if (/^\/(login|authwall|signup|uas\/login)/.test(path)) return 'signed_out';
  if (!path.startsWith('/jobs')) return 'signed_out';
  return 'ok';
}

/** What the page reader returns for one result card. */
export type AccountCard = {
  id: string;
  title: string;
  company: string;
  /** "Córdoba, Córdoba, Argentina (Remote)" and similar. */
  metadata: string;
  /** ISO datetime from the card's <time>, when shown. */
  time: string | null;
};

function workMode(text: string): boolean | null {
  if (/\b(remote|remoto)\b/i.test(text)) return true;
  if (/\b(on-site|presencial|hybrid|h[ií]brido)\b/i.test(text)) return false;
  return null;
}

export function accountCardToJob(card: AccountCard, description: string): Job {
  const location = card.metadata.replace(/\s+/g, ' ').trim() || null;
  return {
    // The same id space as the signed-out source, so the two never duplicate.
    source: 'linkedin',
    sourceId: card.id,
    title: card.title,
    company: card.company || null,
    location,
    url: jobUrl(card.id),
    directUrl: null,
    datePosted: card.time ? card.time.slice(0, 10) : null,
    description,
    isRemote: workMode(location ?? ''),
    salary: { min: null, max: null, currency: null, interval: null },
  };
}
