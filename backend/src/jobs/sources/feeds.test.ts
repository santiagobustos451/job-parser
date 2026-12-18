import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BrowserSession } from '../../browser/session.ts';
import type { SourceContext } from '../source.ts';
import type { Job } from '../types.ts';
import { bumeranToJob } from './bumeran.ts';
import {
  ashbyToJob,
  createCompanyBoardsSource,
  greenhouseToJob,
  leverToJob,
  parseBoard,
} from './company-boards.ts';
import { createGetonbrdSource, gobToJob } from './getonbrd.ts';
import { himalayasToJob } from './himalayas.ts';
import { createRemoteOkSource } from './remoteok.ts';
import { remotiveToJob } from './remotive.ts';
import { parseWwrFeed } from './weworkremotely.ts';
import {
  accountCardToJob,
  accountSearchUrl,
  checkPage,
  postedDate,
} from './linkedin-account-parse.ts';

const NOW = Date.parse('2026-12-15T12:00:00Z');

function ctx(
  over: Partial<SourceContext['settings']> = {},
  accept?: (t: string) => boolean,
): SourceContext {
  return {
    browser: {} as BrowserSession,
    settings: {
      platforms: [],
      country: 'Argentina',
      city: '',
      resultsWanted: 20,
      hoursOld: 72,
      llmTopN: 5,
      maxPagesPerQuery: 2,
      maxQueries: 6,
      companyBoards: [],
      ...over,
    },
    knownJob: () => null as Job | null,
    ...(accept ? { acceptTitle: accept } : {}),
  };
}

function fakeFetch(routes: Record<string, unknown>, calls: string[] = []) {
  return (async (input: string | URL) => {
    const url = String(input);
    calls.push(url);
    const key = Object.keys(routes).find((k) => url.includes(k));
    if (!key) return new Response('not found', { status: 404 });
    const body = routes[key];
    return new Response(typeof body === 'string' ? body : JSON.stringify(body));
  }) as unknown as typeof fetch;
}

const gobItem = (
  id: string,
  title: string,
  published: string,
  modality = 'fully_remote',
) => ({
  id,
  attributes: {
    title,
    functions_headline: 'Funciones',
    functions: '<ul><li>Build APIs</li></ul>',
    remote_modality: modality,
    countries: modality === 'hybrid' ? ['Argentina'] : ['Remote'],
    min_salary: 2000,
    max_salary: 2500,
    published_at: Date.parse(published) / 1000,
    company: { data: { attributes: { name: 'Acme' } } },
  },
  links: { public_url: `https://www.getonbrd.com/jobs/${id}` },
});

test('Get on Board: maps modality, pay and text; stops at a page with nothing fresh', async () => {
  const job = gobToJob(
    gobItem('a', 'Backend Developer', '2026-12-14T10:00:00Z'),
  );
  assert.equal(job.location, 'Remote, anywhere');
  assert.equal(job.isRemote, true);
  assert.deepEqual(job.salary, {
    min: 2000,
    max: 2500,
    currency: 'USD',
    interval: 'monthly',
  });
  assert.match(job.description, /Funciones\n- Build APIs/);
  assert.equal(
    gobToJob(gobItem('b', 'X', '2026-12-14', 'hybrid')).location,
    'Hybrid, Argentina',
  );
  assert.match(
    gobToJob(gobItem('c', 'X', '2026-12-14', 'remote_local')).location!,
    /^Remote, only from/,
  );

  const calls: string[] = [];
  const source = createGetonbrdSource({
    now: () => NOW,
    fetchImpl: fakeFetch(
      {
        'page=1': {
          data: [
            gobItem('new', 'Backend Developer', '2026-12-14T10:00:00Z'),
            gobItem('sales', 'Sales Rep', '2026-12-14'),
          ],
          meta: { total_pages: 3 },
        },
        'page=2': {
          data: [gobItem('old', 'Backend Developer', '2026-11-01')],
          meta: { total_pages: 3 },
        },
      },
      calls,
    ),
  });
  const result = await source.fetch(
    { queries: ['developer'], locations: [] },
    ctx({}, (t) => /developer/i.test(t)),
  );
  assert.deepEqual(
    result.jobs.map((j) => j.sourceId),
    ['new'],
  );
  assert.equal(calls.length, 2);
});

test('RemoteOK: skips the notice entry, maps pay, keeps fresh wanted titles', async () => {
  const source = createRemoteOkSource({
    now: () => NOW,
    fetchImpl: fakeFetch({
      'remoteok.com/api': [
        { legal: 'notice' },
        {
          id: 1,
          position: 'Frontend Developer',
          company: 'A',
          location: 'US Only',
          date: '2026-12-14T00:00:00+00:00',
          salary_min: 90000,
          salary_max: 120000,
          url: 'https://remoteok.com/1',
        },
        {
          id: 2,
          position: 'Frontend Developer',
          date: '2026-10-01T00:00:00+00:00',
        },
        { id: 3, position: 'Accountant', date: '2026-12-14T00:00:00+00:00' },
      ],
    }),
  });
  const result = await source.fetch(
    { queries: [], locations: [] },
    ctx({}, (t) => /developer/i.test(t)),
  );
  assert.equal(result.jobs.length, 1);
  assert.equal(result.jobs[0]!.location, 'Remote (US Only)');
  assert.deepEqual(result.jobs[0]!.salary, {
    min: 90000,
    max: 120000,
    currency: 'USD',
    interval: 'yearly',
  });
});

test('Remotive, Himalayas and We Work Remotely items become jobs', () => {
  const r = remotiveToJob({
    id: 9,
    url: 'https://remotive.com/9',
    title: 'Support Engineer',
    company_name: 'B',
    publication_date: '2026-12-14T08:00:00',
    candidate_required_location: 'Worldwide',
    salary: '$50k',
  });
  assert.equal(r.location, 'Remote (Worldwide)');
  assert.equal(r.datePosted, '2026-12-14');
  assert.match(r.description, /Salary: \$50k/);

  const many = Array.from({ length: 10 }, (_, i) =>
    i === 3 ? 'Argentina' : `C${i}`,
  );
  const h = himalayasToJob(
    {
      guid: 'https://himalayas.app/j/1',
      title: 'Data Engineer',
      pubDate: Date.parse('2026-12-13') / 1000,
      locationRestrictions: many,
    },
    'Argentina',
  );
  assert.equal(h.location, 'Remote, open to Argentina and 9 more countries');
  assert.equal(
    himalayasToJob(
      { guid: 'g', title: 't', locationRestrictions: [] },
      'Argentina',
    ).location,
    'Remote, anywhere',
  );

  const xml = `<rss><channel><item><title>Acme Inc: Senior Developer</title><region>Anywhere in the World</region><country></country><pubDate>Wed, 09 Dec 2026 15:54:32 +0000</pubDate><guid>https://weworkremotely.com/remote-jobs/acme-dev</guid><description>&lt;p&gt;Build &amp;amp; ship&lt;/p&gt;</description></item></channel></rss>`;
  const [w] = parseWwrFeed(xml);
  assert.equal(w!.company, 'Acme Inc');
  assert.equal(w!.title, 'Senior Developer');
  assert.equal(w!.location, 'Remote (Anywhere in the World)');
  assert.equal(w!.datePosted, '2026-12-09');
  assert.equal(w!.description, 'Build & ship');
});

test('company boards: parses entries, maps the three ATS formats, reports bad entries', async () => {
  assert.deepEqual(parseBoard(' Greenhouse : gitlab '), {
    kind: 'greenhouse',
    slug: 'gitlab',
  });
  assert.equal(parseBoard('workday:acme'), null);

  const g = greenhouseToJob(
    {
      id: 1,
      title: 'Backend Engineer',
      company_name: 'GitLab',
      location: { name: 'Remote, LATAM' },
      absolute_url: 'u',
      first_published: '2026-12-08T19:03:42-05:00',
      content: '&lt;p&gt;Hello&lt;/p&gt;',
    },
    'gitlab',
  );
  assert.equal(g.isRemote, true);
  assert.equal(g.description, 'Hello');
  assert.equal(g.datePosted, '2026-12-09');

  const l = leverToJob(
    {
      id: 'x',
      text: 'CTO',
      categories: { location: 'South America' },
      workplaceType: 'remote',
      createdAt: Date.parse('2026-12-01'),
      hostedUrl: 'h',
      descriptionPlain: 'About',
      lists: [{ text: 'You', content: '<li>lead</li>' }],
    },
    'toptal',
  );
  assert.equal(l.location, 'Remote, South America');
  assert.match(l.description, /You\n- lead/);

  const a = ashbyToJob(
    {
      id: 'y',
      title: 'Engineer',
      location: 'New York',
      workplaceType: 'Hybrid',
      jobUrl: 'j',
      publishedAt: '2026-04-07T17:12:35Z',
      compensation: {
        summaryComponents: [
          {
            compensationType: 'Salary',
            interval: '1 YEAR',
            currencyCode: 'USD',
            minValue: 1,
            maxValue: 2,
          },
        ],
      },
    },
    'ramp',
  );
  assert.equal(a.isRemote, false);
  assert.deepEqual(a.salary, {
    min: 1,
    max: 2,
    currency: 'USD',
    interval: 'yearly',
  });

  const source = createCompanyBoardsSource({
    fetchImpl: fakeFetch({
      'boards/gitlab': {
        jobs: [
          {
            id: 5,
            title: 'Backend Engineer',
            absolute_url: 'u',
            location: { name: 'Remote' },
          },
        ],
      },
    }),
  });
  const result = await source.fetch(
    { queries: [], locations: [] },
    ctx({ companyBoards: ['greenhouse:gitlab', 'nonsense'] }),
  );
  assert.equal(result.jobs.length, 1);
  assert.match(result.errors[0]!, /"nonsense" is not like/);
});

test('Bumeran: maps modality, date, company and link', () => {
  const job = bumeranToJob(
    {
      id: 77,
      titulo: 'Analista Funcional ',
      detalle: '<p>Hola</p>',
      empresa: 'X',
      confidencial: true,
      fechaHoraPublicacion: '14-12-2026 10:26:42',
      localizacion: 'Córdoba, Córdoba',
      modalidadTrabajo: 'Híbrido',
    },
    null,
  );
  assert.equal(job.company, null);
  assert.equal(job.location, 'Hybrid, Córdoba, Córdoba');
  assert.equal(job.isRemote, false);
  assert.equal(job.datePosted, '2026-12-14');
  assert.equal(
    job.url,
    'https://www.bumeran.com.ar/empleos/analista-funcional-77.html',
  );
  assert.equal(
    bumeranToJob(
      { id: 1, titulo: 't', modalidadTrabajo: 'Remoto' },
      'https://x/1.html',
    ).isRemote,
    true,
  );
});

test('signed-in LinkedIn: URLs, page checks and cards', () => {
  const url = new URL(accountSearchUrl('developer', 'Argentina', true, 72));
  assert.equal(url.pathname, '/jobs/search/');
  assert.equal(url.searchParams.get('f_TPR'), 'r259200');
  assert.equal(url.searchParams.get('f_WT'), '2');
  assert.equal(url.searchParams.get('sortBy'), 'DD');

  assert.equal(
    checkPage('https://www.linkedin.com/jobs/search/?x=1', 'Jobs'),
    'ok',
  );
  assert.equal(
    checkPage('https://www.linkedin.com/login?session_redirect=x', ''),
    'signed_out',
  );
  assert.equal(
    checkPage('https://www.linkedin.com/authwall?x', ''),
    'signed_out',
  );
  assert.equal(
    checkPage('https://www.linkedin.com/checkpoint/challenge/x', ''),
    'checkpoint',
  );
  assert.equal(
    checkPage(
      'https://www.linkedin.com/jobs/search/',
      'We have detected unusual activity on your account',
    ),
    'checkpoint',
  );

  const job = accountCardToJob(
    {
      id: '123',
      title: 'Data Analyst',
      company: 'Acme',
      metadata: 'Argentina (Remote)',
      time: '2026-12-14T10:00:00Z',
    },
    'Analyse data.',
  );
  assert.equal(job.source, 'linkedin');
  assert.equal(job.sourceId, '123');
  assert.equal(job.url, 'https://www.linkedin.com/jobs/view/123');
  assert.equal(job.datePosted, '2026-12-14');
  assert.equal(job.isRemote, true);
});

test('signed-in LinkedIn: 2026 cards read their age text as a date', () => {
  const now = new Date(NOW);
  assert.equal(postedDate('Posted 1 day ago', now), '2026-12-14');
  assert.equal(postedDate('Reposted 2 weeks ago', now), '2026-12-01');
  assert.equal(postedDate('hace 3 días', now), '2026-12-12');
  assert.equal(postedDate('Publicado hace 5 horas', now), '2026-12-15');
  assert.equal(postedDate('Just now', now), '2026-12-15');
  assert.equal(postedDate('Viewed', now), null);
  const job = accountCardToJob(
    {
      id: '456',
      title: 'Full Stack Developer',
      company: 'Acme',
      metadata: 'Córdoba, Córdoba, Argentina (Hybrid)',
      time: null,
      age: 'Posted 2 days ago',
    },
    '',
    now,
  );
  assert.equal(job.datePosted, '2026-12-13');
  assert.equal(job.isRemote, false);
});
