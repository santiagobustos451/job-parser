// LinkedIn, signed in with a spare account, in the shared visible browser window.
// The user signs in once by hand (Settings > Open browser window); the browser
// profile keeps the session. Reads the "recommended" list and newest-first searches.

import { browserAvailability } from '../../browser/session.ts';
import type { Page } from '../../browser/session.ts';
import type { JobSource } from '../source.ts';
import type { Job } from '../types.ts';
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

/** Runs in the page: scrolls the result list so every card loads, then reads them. */
async function readCards(page: Page): Promise<AccountCard[]> {
  await page
    .waitForSelector('li[data-occludable-job-id]', { timeout: 15000 })
    .catch(() => null);
  for (let i = 0; i < 8; i++) {
    await page.evaluate(() => {
      const items = document.querySelectorAll('li[data-occludable-job-id]');
      items[items.length - 1]?.scrollIntoView({ block: 'end' });
    });
    await page.waitForTimeout(600);
  }
  return page.evaluate(() => {
    const text = (el: Element | null | undefined) =>
      (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
    return [...document.querySelectorAll('li[data-occludable-job-id]')]
      .map((el) => {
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
        };
      })
      .filter((c) => c.id && c.title);
  });
}

/** Opens one card and returns its description, or '' when it did not show. */
async function readDescription(page: Page, id: string): Promise<string> {
  await page.evaluate((jobId) => {
    const card = document.querySelector(
      `li[data-occludable-job-id="${CSS.escape(jobId)}"]`,
    );
    card?.scrollIntoView({ block: 'center' });
    (
      card?.querySelector('a[href*="/jobs/view/"]') ??
      card?.querySelector('[data-job-id]')
    )?.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true }),
    );
  }, id);
  try {
    await page.waitForFunction(
      (jobId) =>
        new URLSearchParams(location.search).get('currentJobId') === jobId &&
        (
          document.querySelector('#job-details, .jobs-description__content')
            ?.textContent ?? ''
        ).trim().length > 100,
      id,
      { timeout: 8000 },
    );
  } catch {
    return '';
  }
  return page.evaluate(() =>
    (
      (
        document.querySelector(
          '#job-details, .jobs-description__content',
        ) as HTMLElement | null
      )?.innerText ?? ''
    )
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
  );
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

      const plan: { label: string; url: string }[] = [
        { label: 'recommended', url: RECOMMENDED_URL },
      ];
      for (const query of request.queries) {
        for (const location of request.locations) {
          const remote = location === 'Remote';
          plan.push({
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
