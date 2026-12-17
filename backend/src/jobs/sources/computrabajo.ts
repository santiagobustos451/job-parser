import { browserAvailability } from '../../browser/session.ts';
import type { Page } from '../../browser/session.ts';
import type {
  FetchRequest,
  FetchResult,
  JobSource,
  SourceContext,
} from '../source.ts';
import type { Job } from '../types.ts';
import { tagFound } from '../types.ts';
import { isoDate, wantsTitle } from './feed-util.ts';
import {
  COMPUTRABAJO_COUNTRIES,
  countryFor,
  detailToJob,
  hoursSince,
  searchUrl,
} from './computrabajo-parse.ts';
import type { DetailOffer, RawCard } from './computrabajo-parse.ts';

const DETAIL_BASE = 'https://oferta.computrabajo.com';
const PAGE_SIZE = 20;
/**
 * Local jobs stay open for weeks and there are few of them, so this board looks
 * back at least this far, whatever the run's window.
 */
const MIN_WINDOW_HOURS = 14 * 24;

export type ComputrabajoOptions = {
  detailBase?: string;
  /** Replaced in tests. Default waits `ms`. */
  sleep?: (ms: number) => Promise<void>;
  /** Random delay between page loads, in ms. */
  pageDelay?: () => number;
  now?: () => number;
};

/** Fewest words a query is shortened to when it finds nothing. */
const MIN_QUERY_WORDS = 2;
/** Words a shortened search must not end on ("líder de"). */
const CONNECTORS = new Set(['de', 'del', 'en', 'y', 'e', 'la', 'el', 'para']);

type PageRead = {
  total: number | null;
  hasHeading: boolean;
  /** The site's "no offers for this search" page. */
  empty: boolean;
  cards: RawCard[];
};

/** Runs inside the browser page. Must be self-contained. */
export function readSearchPage(): PageRead {
  const text = (el: Element | null | undefined) =>
    el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const heading = document.querySelector('h1.title_page');
  const total = Number(text(heading?.querySelector('span')).replace(/\D/g, ''));
  const cards = [...document.querySelectorAll('article.box_offer')].map(
    (el) => {
      const link = el.querySelector('h2 a.js-o-link');
      return {
        id: el.getAttribute('data-id') ?? '',
        title: text(link),
        href: link?.getAttribute('href') ?? '',
        company:
          text(el.querySelector('[offer-grid-article-company-url]')) || null,
        location:
          text(el.querySelector('p.fs16.fc_base.mt5:not(.dFlex) span')) || null,
        tags: [...el.querySelectorAll('span')]
          .map((s) => text(s))
          .filter((t) => /remoto|presencial|h[ií]brido/i.test(t)),
        age:
          [...el.querySelectorAll('p, div, span')]
            .map((n) => text(n))
            .find((t) =>
              /^(hace \d+ \S+|hoy|ayer|m[aá]s de \d+ d[ií]as|\d{1,2} de [a-z]+)$/i.test(
                t,
              ),
            ) ?? null,
      };
    },
  );
  return {
    total: heading && Number.isFinite(total) ? total : null,
    hasHeading: !!heading,
    empty: /no hay ofertas/i.test(document.body?.innerText ?? ''),
    cards,
  };
}

export function createComputrabajoSource(
  options: ComputrabajoOptions = {},
): JobSource {
  const detailBase = options.detailBase ?? DETAIL_BASE;
  const sleep =
    options.sleep ?? ((ms) => new Promise<void>((r) => setTimeout(r, ms)));
  const pageDelay = options.pageDelay ?? (() => 3000 + Math.random() * 2000);
  const now = options.now ?? Date.now;

  async function fetchDetail(id: string): Promise<DetailOffer> {
    const url = `${detailBase}/offer/${id}/d/j?ipo=5&iapo=1`;
    for (let attempt = 1; ; attempt++) {
      const res = await fetch(url);
      if (res.ok) {
        return (await res.json()) as DetailOffer;
      }
      if (res.status < 500 || attempt >= 2) {
        throw new Error(`detail request failed with status ${res.status}`);
      }
      await sleep(1000);
    }
  }

  async function collectCards(
    page: Page,
    urlFor: (n: number) => string,
    maxPages: number,
    errors: string[],
    label: string,
    isKnown: (id: string) => boolean,
    isWanted: (title: string) => boolean,
  ): Promise<{ cards: RawCard[]; failed: boolean }> {
    const cards: RawCard[] = [];
    let failed = false;
    for (let n = 1; n <= maxPages; n++) {
      if (n > 1) await sleep(pageDelay());
      const response = await page.goto(urlFor(n), {
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      });
      const status = response?.status() ?? 0;
      if (status === 403 || status === 429) {
        errors.push(`${label}: blocked by the site (HTTP ${status})`);
        failed = true;
        break;
      }
      const read = await page.evaluate(readSearchPage);
      if (!read.hasHeading && read.cards.length === 0) {
        if (!read.empty) {
          errors.push(
            `${label}: unexpected page (blocked, or the site layout changed)`,
          );
          failed = true;
        }
        break;
      }
      cards.push(...read.cards);
      if (
        read.cards.length === 0 ||
        (read.total !== null && n * PAGE_SIZE >= read.total) ||
        // The best matches come first: a page without a wanted title means the rest is noise.
        !read.cards.some((card) => isWanted(card.title)) ||
        read.cards.every((card) => card.id !== '' && isKnown(card.id))
      )
        break;
    }
    return { cards, failed };
  }

  return {
    id: 'computrabajo',
    label: 'Computrabajo',
    needsBrowser: true,
    queryLanguages: ['es'],
    countries: COMPUTRABAJO_COUNTRIES,
    async availability() {
      const availability = await browserAvailability();
      return availability.ok
        ? { ok: true }
        : { ok: false, reason: availability.reason };
    },
    async fetch(
      request: FetchRequest,
      ctx: SourceContext,
    ): Promise<FetchResult> {
      const jobs: Job[] = [];
      const errors: string[] = [];
      const country = countryFor(ctx.settings.country);
      if (!country) {
        return {
          jobs,
          errors: [
            `country "${ctx.settings.country}" is not supported by Computrabajo`,
          ],
        };
      }
      const maxPages = ctx.settings.maxPagesPerQuery;
      const windowHours = Math.max(ctx.settings.hoursOld, MIN_WINDOW_HOURS);
      const seen = new Set<string>();
      /** "location|term" -> whether that search found anything. */
      const tried = new Map<string, boolean>();
      const page = await ctx.browser.getPage();

      // Cards do not always show a readable age: the posting date settles it.
      const fresh = (job: Job) => {
        const posted = job.datePosted ? Date.parse(job.datePosted) : NaN;
        return (
          Number.isNaN(posted) ||
          now() - posted <= (windowHours + 24) * 3600 * 1000
        );
      };

      async function addJobs(cards: RawCard[], label: string) {
        for (const card of cards) {
          if (!card.id || seen.has(card.id)) continue;
          seen.add(card.id);
          const age = card.age ? hoursSince(card.age, now()) : null;
          if (age !== null && age > windowHours) continue;
          // A title no target wants would be rejected after the detail request.
          if (!wantsTitle(card.title, ctx)) continue;

          const known = ctx.knownJob('computrabajo', card.id);
          if (known) {
            // The employer may have renewed it since it was saved.
            const job =
              age === null
                ? known
                : { ...known, datePosted: isoDate(now() - age * 3600 * 1000) };
            if (fresh(job)) jobs.push(job);
            continue;
          }
          try {
            const job = detailToJob(card, await fetchDetail(card.id), country!);
            if (fresh(job)) jobs.push(job);
          } catch (error) {
            errors.push(
              `${label}: "${card.title}": ${error instanceof Error ? error.message : String(error)}`,
            );
          }
          await sleep(1000);
        }
      }

      for (const query of request.queries) {
        for (const location of request.locations) {
          const from = jobs.length;
          // Queries are written for keyword boards ("Project Manager Python"); this
          // site matches the whole phrase, so an empty result retries with fewer words.
          const words = query.split(/\s+/).filter(Boolean);
          for (;;) {
            const term = words.join(' ');
            const key = `${location}|${term.toLowerCase()}`;
            const label = `"${term}" in "${location}"`;
            const before = tried.get(key);
            if (before === true) break;
            if (before === undefined) {
              try {
                const { cards, failed } = await collectCards(
                  page,
                  (n) => searchUrl(country, term, location, n),
                  maxPages,
                  errors,
                  label,
                  (id) => ctx.knownJob('computrabajo', id) !== null,
                  (title) => wantsTitle(title, ctx),
                );
                tried.set(key, cards.length > 0);
                if (failed) break;
                await addJobs(cards, label);
                await sleep(pageDelay());
                if (cards.length > 0) break;
              } catch (error) {
                errors.push(
                  `${label}: ${error instanceof Error ? error.message : String(error)}`,
                );
                break;
              }
            }
            if (words.length <= MIN_QUERY_WORDS) break;
            words.pop();
            while (CONNECTORS.has((words.at(-1) ?? '').toLowerCase())) {
              words.pop();
            }
            if (words.length < MIN_QUERY_WORDS) break;
          }
          tagFound(jobs, from, query, location);
        }
      }
      return { jobs, errors };
    },
  };
}
