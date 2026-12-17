// Ready-made search links per board, for the user's own browsing (assisted capture).
import { findCountry } from './countries.ts';
import { sweepRequest } from '../runs/search-run.ts';
import type { Target } from '../types/target.ts';

export type LaunchLink = {
  board: 'linkedin' | 'indeed';
  query: string;
  /** A city, or "Remote". */
  location: string;
  url: string;
};

/** Search words per board: the broadest first, taken in turns across targets. */
export const WORDS_PER_BOARD = 10;

const q = encodeURIComponent;

/** `first` words, then `second` ones not already listed, up to the limit. */
function pick(first: string[], second: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const word of [...first, ...second]) {
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(word);
    if (out.length === WORDS_PER_BOARD) break;
  }
  return out;
}

/**
 * Searches for the user's own browsing on the boards the scheduled run reaches
 * worst: Indeed (blocks automated browsers) and LinkedIn (the user's account).
 * One link per word and place (each on-site city, plus remote in the country),
 * newest first and limited to the search window. LinkedIn gets English words
 * first and Indeed Spanish ones, the languages each answers best. The extension
 * reads Indeed's Argentine site only, so other countries get no Indeed links.
 */
export function launchLinks(
  targets: Target[],
  country: string,
  hoursOld: number,
): LaunchLink[] {
  const request = sweepRequest(targets.filter((t) => t.enabled));
  const { base, es } = request.queries;
  const days = Math.max(1, Math.ceil(hoursOld / 24));
  const places = request.locations.filter(
    (l) => l.toLowerCase() !== country.toLowerCase(),
  );
  const links: LaunchLink[] = [];

  for (const location of places) {
    const remote = location === 'Remote';
    for (const query of pick(base, es)) {
      links.push({
        board: 'linkedin',
        query,
        location,
        url:
          `https://www.linkedin.com/jobs/search/?keywords=${q(query)}` +
          `&location=${q(remote ? country : location)}` +
          `&f_TPR=r${hoursOld * 3600}&sortBy=DD${remote ? '&f_WT=2' : ''}`,
      });
    }
  }
  if (findCountry(country)?.code !== 'AR') return links;
  for (const location of places) {
    const remote = location === 'Remote';
    for (const query of pick(es, base)) {
      links.push({
        board: 'indeed',
        query,
        location,
        url:
          `https://ar.indeed.com/jobs?q=${q(query)}&l=${remote ? '' : q(location)}` +
          `&fromage=${days}&sort=date${remote ? '&sc=0kf%3Aattr(DSQF7)%3B' : ''}`,
      });
    }
  }
  return links;
}
