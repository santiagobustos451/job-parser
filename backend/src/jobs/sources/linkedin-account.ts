// LinkedIn, signed in with a spare account, in the shared visible browser window.
// The user signs in once by hand (Settings > Open browser window); the browser
// profile keeps the session. Reads the "recommended" list and newest-first searches.

import { browserAvailability } from '../../browser/session.ts';
import type { Page } from '../../browser/session.ts';
import type { JobSource } from '../source.ts';
import type { Job } from '../types.ts';
import { tagFound } from '../types.ts';
import { errorText, wantsTitle } from './feed-util.ts';
import {
  RECOMMENDED_URL,
  accountCardToJob,
  accountSearchUrl,
  checkPage,
} from './linkedin-account-parse.ts';
import type { AccountCard } from './linkedin-account-parse.ts';

/** Result pages per run, recommendations included. */
const MAX_PAGES = 12;
/** Descriptions opened per run. */
const MAX_DETAILS = 60;

/** Result cards: the older list items, and the 2026 role="button" cards keyed by job id. */
const CARD_SELECTOR =
  'li[data-occludable-job-id], [role="button"][componentkey^="job-card-component-ref-"]';

/** Runs in the page: scrolls the result list so every card loads, then reads them. */
export async function readCards(page: Page): Promise<AccountCard[]> {
  await page
    .waitForSelector(CARD_SELECTOR, { timeout: 15000 })
    .catch(() => null);
  for (let i = 0; i < 8; i++) {
    await page.evaluate((selector) => {
      const items = document.querySelectorAll(selector);
      items[items.length - 1]?.scrollIntoView({ block: 'end' });
    }, CARD_SELECTOR);
    await page.waitForTimeout(600);
  }
  return page.evaluate(() => {
    const text = (el: Element | null | undefined) =>
      (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
    // 2026 layout: title, company, place and age are plain paragraphs.
    const current = [
      ...document.querySelectorAll(
        '[role="button"][componentkey^="job-card-component-ref-"]',
      ),
    ].map((el) => {
      const paras = [...el.querySelectorAll('p')];
      const titleP =
        paras.find((p) => p.querySelector('span[aria-hidden="true"]')) ??
        paras[0];
      const rest = paras
        .filter((p) => p !== titleP && !p.closest('button'))
        .map(text);
      return {
        id: (el.getAttribute('componentkey') ?? '').replace(
          'job-card-component-ref-',
          '',
        ),
        title: text(
          titleP?.querySelector('span[aria-hidden="true"]') ?? titleP,
        ),
        company: rest[0] ?? '',
        metadata: rest[1] ?? '',
        time: null,
        age:
          rest.find((t) =>
            /\b(posted|ago|hace|publicad|reposted)\b/i.test(t),
          ) ?? null,
      };
    });
    const older = [
      ...document.querySelectorAll('li[data-occludable-job-id]'),
    ].map((el) => {
      const title = el.querySelector(
        '.job-card-list__title, .job-card-list__title--link, a[href*="/jobs/view/"]',
      );
      return {
        id: el.getAttribute('data-occludable-job-id') ?? '',
        title: text(
          title?.querySelector('span[aria-hidden="true"]') ??
            title?.querySelector('strong') ??
            title,
        ),
        company: text(el.querySelector('.artdeco-entity-lockup__subtitle')),
        metadata: text(
          el.querySelector(
            '.job-card-container__metadata-wrapper, .artdeco-entity-lockup__caption',
          ),
        ),
        time: el.querySelector('time')?.getAttribute('datetime') ?? null,
        age: null,
      };
    });
    return [...older, ...current].filter((c) => c.id && c.title);
  });
}

/** Runs in the page: the job id the detail panel shows, and its description text. */
export function panelState(): { id: string | null; description: string } {
  const text = (el: Element | null | undefined) =>
    (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const panelId =
    document
      .querySelector(
        '[componentkey^="JobDetailsPeopleWhoCanHelpSlot_"], [componentkey^="JobMatchRef_"]',
      )
      ?.getAttribute('componentkey')
      ?.match(/_(\d+)$/)?.[1] ?? null;
  const about = [...document.querySelectorAll('h2')].find((h) =>
    /^(about the job|acerca del empleo)$/i.test(text(h)),
  );
  const body =
    document.querySelector('#job-details, .jobs-description__content') ??
    about?.parentElement?.parentElement?.querySelector(
      '[data-testid="expandable-text-box"]',
    );
  return {
    id: panelId ?? new URLSearchParams(location.search).get('currentJobId'),
    description: ((body as HTMLElement | null)?.innerText ?? '')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/\n*…\s*(more|ver más|más)\s*$/i, '')
      .trim(),
  };
}

/** Opens one card with a real click and returns its description, or '' when it did not show. */
async function readDescription(page: Page, id: string): Promise<string> {
  const card = page
    .locator(
      `[role="button"][componentkey="job-card-component-ref-${id}"], li[data-occludable-job-id="${id}"] a[href*="/jobs/view/"]`,
    )
    .first();
  try {
    await card.scrollIntoViewIfNeeded({ timeout: 5000 });
    await card.click({ timeout: 5000 });
  } catch {
    return '';
  }
  // Wait for the panel to show this job with its description.
  for (let waited = 0; waited < 8000; waited += 400) {
    const state = await page.evaluate(panelState);
    if (state.id === id && state.description.length > 100) {
      return state.description;
    }
    await page.waitForTimeout(400);
  }
  return '';
}

export function createLinkedinAccountSource(
  options: { sleep?: (ms: number) => Promise<void> } = {},
): JobSource {
  const sleep =
    options.sleep ?? ((ms) => new Promise<void>((r) => setTimeout(r, ms)));
  return {
    id: 'linkedin-account',
    label: 'LinkedIn (signed in)',
    needsBrowser: true,
    queryLanguages: ['base', 'es'],
    async availability() {
      const browser = await browserAvailability();
      return browser.ok ? { ok: true } : { ok: false, reason: browser.reason };
    },
    async fetch(request, ctx) {
      const page = await ctx.browser.getPage();
      const jobs: Job[] = [];
      const errors: string[] = [];
      const seen = new Set<string>();
      let pages = 0;
      let details = 0;
      const country = ctx.settings.country;

      const plan: {
        label: string;
        url: string;
        query: string;
        location: string;
      }[] = [
        {
          label: 'recommended',
          url: RECOMMENDED_URL,
          query: '(recommended)',
          location: '',
        },
      ];
      for (const query of request.queries) {
        for (const location of request.locations) {
          const remote = location === 'Remote';
          plan.push({
            query,
            location,
            label: `"${query}" in "${location}"`,
            url: accountSearchUrl(
              query,
              remote
                ? country
                : location.includes(',')
                  ? location
                  : `${location}, ${country}`,
              remote,
              ctx.settings.hoursOld,
            ),
          });
        }
      }

      for (const step of plan.slice(0, MAX_PAGES)) {
        try {
          if (pages > 0) await sleep(3000 + Math.random() * 2000);
          pages++;
          await page.goto(step.url, {
            waitUntil: 'domcontentloaded',
            timeout: 30000,
          });
          await page.waitForTimeout(2500);
          const check = checkPage(
            page.url(),
            await page.evaluate(() => document.body?.innerText ?? ''),
          );
          if (check === 'signed_out') {
            return {
              jobs,
              errors,
              requests: pages,
              blocked:
                'not signed in: open the browser window from Settings and sign in to the spare account',
            };
          }
          if (check === 'checkpoint') {
            return {
              jobs,
              errors,
              requests: pages,
              blocked:
                'LinkedIn asked to verify the account: open the browser window and resolve it by hand',
            };
          }
          const cards = await readCards(page);
          const from = jobs.length;
          for (const card of cards) {
            if (seen.has(card.id)) continue;
            seen.add(card.id);
            // The recommendations are LinkedIn's own pick, so the title check is
            // left to the targets' filters; searches skip unwanted titles here.
            if (step.url !== RECOMMENDED_URL && !wantsTitle(card.title, ctx))
              continue;
            const known = ctx.knownJob('linkedin', card.id);
            let description = known?.description ?? '';
            if (!description && details < MAX_DETAILS) {
              details++;
              description = await readDescription(page, card.id);
              await sleep(1500 + Math.random() * 1500);
            }
            jobs.push(accountCardToJob(card, description));
          }
          tagFound(jobs, from, step.query, step.location);
        } catch (error) {
          errors.push(
            `LinkedIn (signed in) ${step.label}: ${errorText(error)}`,
          );
        }
      }
      return { jobs, errors, requests: pages };
    },
  };
}
