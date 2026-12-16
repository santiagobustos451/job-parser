import type {
  FetchRequest,
  FetchResult,
  JobSource,
  SourceContext,
} from '../source.ts';
import { remoteFromText } from '../remote.ts';
import type { Job } from '../types.ts';
import { tagFound } from '../types.ts';
import {
  detailUrl,
  isAuthWall,
  isEmptyPage,
  jobUrl,
  parseDetail,
  parseSearchCards,
  searchUrl,
} from './linkedin-parse.ts';
import type { SearchCard, WorkType } from './linkedin-parse.ts';

/** Region names that mean "search Latin America as a whole". */
const LATAM = /^(latam|latin america|latinoamerica|america latina)$/i;

/** Requests one fetch() call may make (search pages + job details, retries included). */
const MAX_REQUESTS = 300;
/** After a block, LinkedIn is left alone for this long. */
const BLOCK_PAUSE_MS = 30 * 60 * 1000;
/**
 * Tries per request. The signed-out endpoints answer 429 to a large share of
 * requests at random (about half, measured Dec 2026, whatever the pacing) and
 * accept the same request seconds later, so one 429 is not a block.
 */
const MAX_ATTEMPTS = 5;
/**
 * Refusals in a row, over all requests, that mean a real block. Random 429s
 * at a 50% rate produce a streak this long about once in 4000 requests.
 */
const BLOCK_STREAK = 12;
/** A request that has not answered by then is abandoned (fetch has no timeout of its own). */
const REQUEST_TIMEOUT_MS = 20000;

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml',
  'Accept-Language': 'es-AR,es;q=0.9,en;q=0.8',
};

export type LinkedinOptions = {
  /** Replaced in tests. */
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  /** Random delay between search pages, in ms. */
  pageDelay?: () => number;
  /** Random delay between job detail requests, in ms. */
  detailDelay?: () => number;
  /** Wait before retry number `attempt` (1-based) of a throttled request, in ms. */
  retryDelay?: (attempt: number) => number;
  now?: () => number;
  maxRequests?: number;
};

class Blocked extends Error {}

function capitalize(value: string): string {
  return value.replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
}

/**
 * LinkedIn through its public (signed-out) job pages: a search fragment that
 * lists cards and one fragment per posting for the description. No login.
 * Requests are serial and spaced out. A throttled request (429) is retried a
 * few times with growing waits and then skipped. A long streak of refusals, a
 * redirect or a sign-in wall ends the run and pauses the source.
 */
export function createLinkedinSource(options: LinkedinOptions = {}): JobSource {
  const fetchImpl = options.fetchImpl ?? fetch;
  const sleep =
    options.sleep ?? ((ms) => new Promise<void>((r) => setTimeout(r, ms)));
  const pageDelay = options.pageDelay ?? (() => 3000 + Math.random() * 3000);
  const detailDelay =
    options.detailDelay ?? (() => 1500 + Math.random() * 2000);
  const retryDelay =
    options.retryDelay ??
    ((attempt) =>
      Math.min(20000, 4000 * 2 ** (attempt - 1)) + Math.random() * 2000);
  const now = options.now ?? Date.now;
  const maxRequests = options.maxRequests ?? MAX_REQUESTS;

  let blockedUntil = 0;
  let blockReason = '';
  /** 429 answers in a row, over all requests. */
  let refusals = 0;

  function pausedMessage(): string {
    const minutes = Math.ceil((blockedUntil - now()) / 60000);
    return `paused for ${minutes} more min after a block (${blockReason})`;
  }

  return {
    id: 'linkedin',
    label: 'LinkedIn',
    needsBrowser: false,
    queryLanguages: ['base', 'es'],
    availability: async () => ({ ok: true }),
    async fetch(
      request: FetchRequest,
      ctx: SourceContext,
    ): Promise<FetchResult> {
      const jobs: Job[] = [];
      const errors: string[] = [];
      let requests = 0;

      if (blockedUntil > now()) {
        return {
          jobs,
          errors: [pausedMessage()],
          requests,
          blocked: blockReason,
        };
      }

      const country = capitalize(ctx.settings.country);
      const seen = new Set<string>();
      let first = true;

      async function get(url: string, delay: () => number): Promise<string> {
        if (!first) await sleep(delay());
        first = false;
        let res: Response;
        for (let attempt = 1; ; attempt++) {
          if (requests >= maxRequests) {
            throw new Blocked('budget');
          }
          requests++;
          res = await fetchImpl(url, {
            headers: HEADERS,
            redirect: 'manual',
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
          });
          if (res.status !== 429) {
            refusals = 0;
            break;
          }
          refusals++;
          if (refusals >= BLOCK_STREAK) {
            blockReason = `HTTP 429 on ${BLOCK_STREAK} requests in a row`;
            blockedUntil = now() + BLOCK_PAUSE_MS;
            refusals = 0;
            throw new Blocked('site');
          }
          if (attempt >= MAX_ATTEMPTS) {
            // This one request is given up; the run goes on.
            throw new Error(`refused ${MAX_ATTEMPTS} times (HTTP 429)`);
          }
          await sleep(retryDelay(attempt));
        }
        if (
          res.status === 999 ||
          res.status === 401 ||
          res.status === 403 ||
          (res.status >= 300 && res.status < 400)
        ) {
          blockReason = `HTTP ${res.status}`;
          blockedUntil = now() + BLOCK_PAUSE_MS;
          throw new Blocked('site');
        }
        const body = await res.text();
        if (res.ok && isAuthWall(body)) {
          blockReason = 'sign-in wall';
          blockedUntil = now() + BLOCK_PAUSE_MS;
          throw new Blocked('site');
        }
        if (!res.ok) {
          // 400 is how the endpoint answers past the last page.
          if (res.status === 400) return '';
          throw new Error(`request failed with status ${res.status}`);
        }
        return body;
      }

      const wantsLatam = (request.remoteRegions ?? []).some((region) =>
        LATAM.test(region.normalize('NFD').replace(/\p{M}/gu, '').trim()),
      );
      /** The searches one query turns into: each city, the country remote, Latin America remote. */
      function places(
        query: string,
      ): { place: string; remote: boolean; label: string }[] {
        return request.locations.flatMap((location) => {
          if (location !== 'Remote') {
            return [
              {
                place: location.includes(',')
                  ? location
                  : `${location}, ${country}`,
                remote: false,
                label: `"${query}" in "${location}"`,
              },
            ];
          }
          const remote = [
            { place: country, remote: true, label: `"${query}" in "Remote"` },
          ];
          if (wantsLatam) {
            remote.push({
              place: 'Latin America',
              remote: true,
              label: `"${query}" in "Remote, Latin America"`,
            });
          }
          return remote;
        });
      }

      async function addCard(
        card: SearchCard,
        remote: boolean,
        label: string,
      ): Promise<void> {
        if (seen.has(card.id)) return;
        seen.add(card.id);
        const known = ctx.knownJob('linkedin', card.id);
        if (known) {
          jobs.push(known);
          return;
        }
        const base: Job = {
          source: 'linkedin',
          sourceId: card.id,
          title: card.title,
          company: card.company,
          location: card.location,
          url: jobUrl(card.id),
          directUrl: null,
          datePosted: card.datePosted,
          description: '',
          isRemote: remote ? true : remoteFromText(card.title, ''),
          salary: { min: null, max: null, currency: null, interval: null },
        };
        if (ctx.acceptTitle && !ctx.acceptTitle(card.title)) {
          // The run rejects it by title anyway: do not spend a request on it.
          jobs.push(base);
          return;
        }
        try {
          const detail = parseDetail(
            await get(detailUrl(card.id), detailDelay),
          );
          if (!detail) {
            errors.push(
              `${label}: "${card.title}": no description on the page`,
            );
            return;
          }
          jobs.push({
            ...base,
            description: detail.description,
            directUrl: detail.directUrl,
            ...(detail.applyOnBoard === undefined
              ? {}
              : { applyOnBoard: detail.applyOnBoard }),
            isRemote: remote
              ? true
              : remoteFromText(card.title, detail.description),
          });
        } catch (error) {
          if (error instanceof Blocked) throw error;
          errors.push(
            `${label}: "${card.title}": ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }

      let current: { from: number; query: string; where: string } | null = null;
      try {
        for (const query of request.queries) {
          for (const { place, remote, label } of places(query)) {
            const from = jobs.length;
            const where = remote
              ? place === country
                ? 'Remote'
                : `Remote (${place})`
              : place.replace(`, ${country}`, '');
            current = { from, query, where };
            const workType: WorkType = remote ? 'remote' : 'any';
            let start = 0;
            let collected = 0;
            for (
              let page = 1;
              page <= ctx.settings.maxPagesPerQuery &&
              collected < ctx.settings.resultsWanted;
              page++
            ) {
              let cards: SearchCard[];
              try {
                const html = await get(
                  searchUrl({
                    keywords: query,
                    location: place,
                    workType,
                    hoursOld: ctx.settings.hoursOld,
                    start,
                  }),
                  pageDelay,
                );
                cards = parseSearchCards(html);
                if (!isEmptyPage(html) && cards.length === 0) {
                  errors.push(
                    `${label}: unexpected page (the site layout may have changed)`,
                  );
                }
              } catch (error) {
                if (error instanceof Blocked) throw error;
                errors.push(
                  `${label}: ${error instanceof Error ? error.message : String(error)}`,
                );
                break;
              }
              if (cards.length === 0) break;
              start += cards.length;
              for (const card of cards.slice(
                0,
                ctx.settings.resultsWanted - collected,
              )) {
                await addCard(card, remote, label);
                collected++;
              }
              // Newest first: a page of jobs we already have means the rest is older.
              if (cards.every((card) => ctx.knownJob('linkedin', card.id)))
                break;
            }
            tagFound(jobs, from, query, where);
          }
        }
      } catch (error) {
        if (!(error instanceof Blocked)) throw error;
        // The interrupted search keeps the jobs it had found.
        if (current) {
          tagFound(jobs, current.from, current.query, current.where);
        }
        if (error.message === 'budget') {
          errors.push(
            `stopped after ${maxRequests} requests; the remaining searches wait for the next run`,
          );
          return { jobs, errors, requests };
        }
        errors.push(
          `blocked by the site (${blockReason}); LinkedIn is paused for 30 minutes`,
        );
        return { jobs, errors, requests, blocked: blockReason };
      }
      return { jobs, errors, requests };
    },
  };
}
