import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { browserSession } from '../../browser/session.ts';
import type { SourceContext } from '../source.ts';
import type { Job } from '../types.ts';
import { createLinkedinSource } from './linkedin.ts';
import {
  decodeEntities,
  htmlToText,
  parseDetail,
  isEmptyPage,
  parseSearchCards,
  searchUrl,
} from './linkedin-parse.ts';

const fixture = (name: string) =>
  readFileSync(join(import.meta.dirname, '__fixtures__', name), 'utf8');
const SEARCH = fixture('linkedin-search.html');
const DETAIL = fixture('linkedin-detail.html');

function context(overrides: Partial<SourceContext> = {}): SourceContext {
  return {
    settings: {
      platforms: ['linkedin'],
      country: 'argentina',
      city: '',
      resultsWanted: 10,
      hoursOld: 48,
      llmTopN: 5,
      maxPagesPerQuery: 2,
      maxQueries: 6,
      companyBoards: [],
    },
    browser: browserSession,
    knownJob: () => null,
    ...overrides,
  };
}

/** A fake LinkedIn: answers by URL and records what was asked. */
function fakeSite(
  answer: (url: URL, n: number) => { status?: number; body?: string },
) {
  const calls: URL[] = [];
  const fetchImpl = (async (input: string | URL | Request) => {
    const url = new URL(String(input));
    calls.push(url);
    const { status = 200, body = '' } = answer(url, calls.length);
    return new Response(body, { status });
  }) as typeof fetch;
  return { calls, fetchImpl };
}

const quiet = {
  sleep: async () => {},
  pageDelay: () => 0,
  detailDelay: () => 0,
  retryDelay: () => 0,
};

test('searchUrl: time window in seconds, remote filter only when asked', () => {
  const remote = new URL(
    searchUrl({
      keywords: 'project manager',
      location: 'Argentina',
      workType: 'remote',
      hoursOld: 48,
      start: 10,
    }),
  );
  assert.equal(remote.searchParams.get('f_TPR'), 'r172800');
  assert.equal(remote.searchParams.get('f_WT'), '2');
  assert.equal(remote.searchParams.get('start'), '10');
  assert.equal(remote.searchParams.get('sortBy'), 'DD');
  const any = new URL(
    searchUrl({
      keywords: 'x',
      location: 'Córdoba, Argentina',
      workType: 'any',
      hoursOld: 24,
      start: 0,
    }),
  );
  assert.equal(any.searchParams.get('f_WT'), null);
  assert.equal(any.searchParams.get('location'), 'Córdoba, Argentina');
});

test('parseSearchCards reads the fixture cards', () => {
  const cards = parseSearchCards(SEARCH);
  assert.equal(cards.length, 3);
  assert.deepEqual(cards[0], {
    id: '4492920889',
    title: 'Project Manager - Ubuntu Embedded Systems',
    company: 'Canonical',
    location: 'Buenos Aires, Provincia de Buenos Aires, Argentina',
    datePosted: '2026-12-11',
  });
  assert.deepEqual(parseSearchCards('<html>nothing here</html>'), []);
});

test('parseDetail reads the description as text; null without one', () => {
  const detail = parseDetail(DETAIL);
  assert.ok(detail);
  assert.match(detail.description, /^Canonical is a leading provider/);
  assert.ok(detail.description.length > 500);
  assert.doesNotMatch(detail.description, /<[a-z]/i);
  assert.equal(parseDetail('<div>sign in</div>'), null);
});

test('text helpers: entities and line breaks', () => {
  assert.equal(
    decodeEntities('R&amp;D &#39;x&#x27; &nbsp;&bogus;'),
    "R&D 'x'  &bogus;",
  );
  assert.equal(
    htmlToText('<p>One&nbsp;two</p><ul><li>a</li><li>b</li></ul><br>end'),
    'One two\n\n- a\n\n- b\n\nend',
  );
});

test('fetch: cards become jobs with descriptions; known and unwanted titles cost no detail request', async () => {
  const site = fakeSite((url) =>
    url.pathname.endsWith('/search')
      ? { body: url.searchParams.get('start') === '0' ? SEARCH : '' }
      : { body: DETAIL },
  );
  const cards = parseSearchCards(SEARCH);
  const known: Job = {
    source: 'linkedin',
    sourceId: cards[1]!.id,
    title: 'stored',
    company: null,
    location: null,
    url: 'u',
    directUrl: null,
    datePosted: null,
    description: 'stored description',
    isRemote: true,
    salary: { min: null, max: null, currency: null, interval: null },
  };
  const source = createLinkedinSource({ ...quiet, fetchImpl: site.fetchImpl });
  const result = await source.fetch(
    { queries: ['project manager'], locations: ['Remote'] },
    context({
      knownJob: (_s, id) => (id === known.sourceId ? known : null),
      acceptTitle: (title) => title !== cards[2]!.title,
    }),
  );

  assert.deepEqual(result.errors, []);
  assert.equal(result.blocked, undefined);
  assert.equal(result.jobs.length, 3);
  const [first, second, third] = result.jobs as [Job, Job, Job];
  assert.equal(first.sourceId, '4492920889');
  assert.equal(first.url, 'https://www.linkedin.com/jobs/view/4492920889');
  assert.match(first.description, /^Canonical/);
  assert.equal(first.isRemote, true);
  assert.equal(second, known);
  assert.equal(third.description, '');
  // 2 search pages (the second is empty) + 1 detail.
  assert.equal(result.requests, 3);
  const search = site.calls[0]!;
  assert.equal(search.searchParams.get('location'), 'Argentina');
  assert.equal(search.searchParams.get('f_WT'), '2');
});

test('fetch: a city search adds the country and does not claim remote', async () => {
  const site = fakeSite((url) =>
    url.pathname.endsWith('/search')
      ? { body: url.searchParams.get('start') === '0' ? SEARCH : '' }
      : { body: DETAIL },
  );
  const source = createLinkedinSource({ ...quiet, fetchImpl: site.fetchImpl });
  const result = await source.fetch(
    { queries: ['analista'], locations: ['Córdoba'] },
    context(),
  );
  assert.equal(
    site.calls[0]!.searchParams.get('location'),
    'Córdoba, Argentina',
  );
  assert.equal(site.calls[0]!.searchParams.get('f_WT'), null);
  assert.ok(result.jobs.every((job) => job.isRemote !== true));
});

test('fetch: a throttled request is retried and the run goes on', async () => {
  // Every other answer is a 429, as the live site does.
  const site = fakeSite((url, n) =>
    n % 2 === 1
      ? { status: 429 }
      : url.pathname.endsWith('/search')
        ? { body: url.searchParams.get('start') === '0' ? SEARCH : '' }
        : { body: DETAIL },
  );
  const source = createLinkedinSource({ ...quiet, fetchImpl: site.fetchImpl });
  const result = await source.fetch(
    { queries: ['a'], locations: ['Remote'] },
    context(),
  );
  assert.deepEqual(result.errors, []);
  assert.equal(result.blocked, undefined);
  assert.equal(result.jobs.length, 3);
  assert.ok(result.jobs.every((job) => job.description !== ''));
  // 2 search pages + 3 details, each sent twice.
  assert.equal(result.requests, 10);
});

test('fetch: a request that stays refused is skipped and the run goes on', async () => {
  // The first detail is refused five times; everything else works.
  let detailCalls = 0;
  const site = fakeSite((url) => {
    if (url.pathname.endsWith('/search')) {
      return { body: url.searchParams.get('start') === '0' ? SEARCH : '' };
    }
    return ++detailCalls <= 5 ? { status: 429 } : { body: DETAIL };
  });
  const source = createLinkedinSource({ ...quiet, fetchImpl: site.fetchImpl });
  const result = await source.fetch(
    { queries: ['a'], locations: ['Remote'] },
    context(),
  );
  assert.equal(result.blocked, undefined);
  assert.equal(result.jobs.length, 2);
  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0]!, /refused 5 times/);
});

test('fetch: twelve refusals in a row stop the run and pause the source', async () => {
  let clock = 1_000_000;
  const site = fakeSite((url, n) =>
    n === 1 ? { body: SEARCH } : n === 2 ? { body: DETAIL } : { status: 429 },
  );
  const source = createLinkedinSource({
    ...quiet,
    fetchImpl: site.fetchImpl,
    now: () => clock,
  });
  const request = { queries: ['a', 'b'], locations: ['Remote'] };
  const result = await source.fetch(request, context());
  assert.match(result.blocked ?? '', /HTTP 429 on 12 requests/);
  assert.equal(result.jobs.length, 1);
  assert.equal(site.calls.length, 14);
  assert.match(result.errors.at(-1)!, /blocked by the site/);

  // While paused nothing is requested.
  const again = await source.fetch(request, context());
  assert.equal(site.calls.length, 14);
  assert.match(again.blocked ?? '', /HTTP 429/);
  assert.match(again.errors[0]!, /paused for 30 more min/);

  // After the pause it tries again.
  clock += 30 * 60 * 1000 + 1;
  await source.fetch(request, context());
  assert.ok(site.calls.length > 14);
});

test('fetch: a redirect to sign-in counts as a block', async () => {
  const site = fakeSite(() => ({ status: 302 }));
  const source = createLinkedinSource({ ...quiet, fetchImpl: site.fetchImpl });
  const result = await source.fetch(
    { queries: ['a'], locations: ['Remote'] },
    context(),
  );
  assert.equal(result.blocked, 'HTTP 302');
  assert.deepEqual(result.jobs, []);
});

test('fetch: the request budget ends the run without a block', async () => {
  const site = fakeSite((url) =>
    url.pathname.endsWith('/search') ? { body: SEARCH } : { body: DETAIL },
  );
  const source = createLinkedinSource({
    ...quiet,
    fetchImpl: site.fetchImpl,
    maxRequests: 3,
  });
  const result = await source.fetch(
    { queries: ['a'], locations: ['Remote'] },
    context(),
  );
  assert.equal(site.calls.length, 3);
  assert.equal(result.blocked, undefined);
  assert.equal(result.jobs.length, 2);
  assert.match(result.errors.at(-1)!, /stopped after 3 requests/);
});

test('fetch: a page without cards is reported, not silently empty', async () => {
  const site = fakeSite(() => ({
    body: '<html><body>Something else</body></html>',
  }));
  const source = createLinkedinSource({ ...quiet, fetchImpl: site.fetchImpl });
  const result = await source.fetch(
    { queries: ['a'], locations: ['Remote'] },
    context(),
  );
  assert.deepEqual(result.jobs, []);
  assert.match(result.errors[0]!, /unexpected page/);
});

test('fetch: remote also searches Latin America when a target lists it', async () => {
  const site = fakeSite(() => ({ body: '' }));
  const source = createLinkedinSource({ ...quiet, fetchImpl: site.fetchImpl });
  await source.fetch(
    {
      queries: ['developer'],
      locations: ['Córdoba', 'Remote'],
      remoteRegions: ['Argentina', 'LATAM'],
    },
    context(),
  );
  assert.deepEqual(
    site.calls.map((url) => [
      url.searchParams.get('location'),
      url.searchParams.get('f_WT'),
    ]),
    [
      ['Córdoba, Argentina', null],
      ['Argentina', '2'],
      ['Latin America', '2'],
    ],
  );
});

test('fetch: a page of jobs we already have ends the paging', async () => {
  const site = fakeSite(() => ({ body: SEARCH }));
  const source = createLinkedinSource({ ...quiet, fetchImpl: site.fetchImpl });
  const stored = (id: string): Job => ({
    source: 'linkedin',
    sourceId: id,
    title: 'stored',
    company: null,
    location: null,
    url: 'u',
    directUrl: null,
    datePosted: null,
    description: 'd',
    isRemote: true,
    salary: { min: null, max: null, currency: null, interval: null },
  });
  const result = await source.fetch(
    { queries: ['developer'], locations: ['Remote'] },
    context({ knownJob: (_s, id) => stored(id) }),
  );
  // One search page, no details, no second page (the settings allow two).
  assert.equal(site.calls.length, 1);
  assert.equal(result.jobs.length, 3);
});

test('isEmptyPage: the empty end-of-results document is not a layout change', () => {
  assert.equal(isEmptyPage(''), true);
  assert.equal(isEmptyPage('<!DOCTYPE html>\n\n<!---->  \n'), true);
  assert.equal(isEmptyPage(SEARCH), false);
  assert.equal(
    isEmptyPage('<!DOCTYPE html><html><body>Something else</body></html>'),
    false,
  );
});

test('fetch: searches abroad come last, with requests of their own', async () => {
  const site = fakeSite((url) =>
    url.pathname.endsWith('/search') ? { body: SEARCH } : { body: DETAIL },
  );
  const source = createLinkedinSource({
    ...quiet,
    fetchImpl: site.fetchImpl,
    maxRequests: 1,
    abroadRequests: 2,
  });
  const result = await source.fetch(
    {
      queries: ['a'],
      locations: ['Remote'],
      abroad: [
        { place: 'Spain', queries: ['b'] },
        { place: 'Brazil', queries: ['b'] },
      ],
    },
    context(),
  );
  const places = site.calls
    .map((call) => new URL(String(call)).searchParams.get('location'))
    .filter(Boolean);
  assert.equal(places[0], 'Argentina');
  assert.equal(places[1], 'Spain');
  assert.equal(result.blocked, undefined);
  assert.equal(result.errors.filter((e) => /at home|abroad/.test(e)).length, 2);
});
