import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { findChromium } from '../../browser/chromium.ts';
import type { BrowserSession } from '../../browser/session.ts';
import type { SourceContext } from '../source.ts';
import type { Job } from '../types.ts';
import { createComputrabajoSource, readSearchPage } from './computrabajo.ts';
import {
  countryFor,
  detailToJob,
  hoursSince,
  searchUrl,
} from './computrabajo-parse.ts';
import type { DetailOffer, RawCard } from './computrabajo-parse.ts';

/** The detail fixture was posted on 2026-09-23 and renewed on 2026-10-25; tests run "one day later". */
const FIXTURE_NOW = () => Date.parse('2026-10-26T12:00:00');

const fixtures = join(import.meta.dirname, '__fixtures__');
const detail: DetailOffer = JSON.parse(
  readFileSync(join(fixtures, 'computrabajo-detail.json'), 'utf8'),
);
const ar = countryFor('Argentina')!;

const card: RawCard = {
  id: '97E93A72D240E2DF61373E686DCF3405',
  title: 'Analista Funcional',
  href: '/ofertas-de-trabajo/oferta-x-97E93A72D240E2DF61373E686DCF3405#lc=List',
  company: 'Yel',
  location: 'Córdoba, Córdoba',
  tags: [],
  age: 'Hace 16 horas',
};

test('countryFor / searchUrl', () => {
  assert.equal(countryFor('Argentina')?.code, 'ar');
  assert.equal(countryFor('  MÉXICO ')?.code, 'mx');
  assert.equal(countryFor('Atlantis'), null);
  assert.equal(
    searchUrl(ar, 'Analista Funcional', 'Córdoba, Argentina', 1),
    'https://ar.computrabajo.com/trabajo-de-analista-funcional-en-cordoba',
  );
  assert.equal(
    searchUrl(ar, 'Desarrollador Node.js', 'Remote', 2),
    'https://ar.computrabajo.com/trabajo-de-desarrollador-node-js-en-remoto?p=2',
  );
});

test('hoursSince', () => {
  assert.equal(hoursSince('Hace  16  horas'), 16);
  assert.equal(hoursSince('Hace 2 días'), 48);
  assert.equal(hoursSince('Hace 1 semana'), 168);
  assert.equal(hoursSince('Hace 1 mes'), 720);
  assert.equal(hoursSince('Hoy'), 0);
  assert.equal(hoursSince('Ayer'), 24);
  assert.equal(hoursSince('Más de 30 días'), 31 * 24);
  const now = new Date(2026, 11, 16, 12).getTime();
  assert.equal(hoursSince('19 de noviembre', now), 27 * 24 + 12);
  // No year on the site: a later date was last year's.
  assert.equal(hoursSince('20 de diciembre', now), 361 * 24 + 12);
  assert.equal(hoursSince('algo raro'), null);
});

test('detailToJob maps the fields we use', () => {
  const job = detailToJob(card, detail, ar);
  assert.equal(job.source, 'computrabajo');
  assert.equal(job.sourceId, card.id);
  assert.equal(job.company, 'Yel');
  assert.equal(job.location, 'Córdoba, Córdoba, Argentina');
  // The renewed date, as the site shows it.
  assert.equal(job.datePosted, '2026-10-25');
  assert.ok(job.description.startsWith('En Yel'));
  // No hash, absolute URL.
  assert.equal(
    job.url,
    'https://ar.computrabajo.com/ofertas-de-trabajo/oferta-x-97E93A72D240E2DF61373E686DCF3405',
  );
  // The offer says iwt 1 but the title and description say hybrid.
  assert.equal(job.isRemote, false);
  assert.deepEqual(job.salary, {
    min: null,
    max: null,
    currency: null,
    interval: null,
  });
});

test('detailToJob: remote flag and salary rules', () => {
  const remote = detailToJob(
    card,
    { o: { ...detail.o, iwt: 2, smin: 900000, smax: 1200000 } },
    ar,
  );
  assert.equal(remote.isRemote, true);
  assert.deepEqual(remote.salary, {
    min: 900000,
    max: 1200000,
    currency: 'ARS',
    interval: null,
  });
  // An amount typed only to fill the field.
  const filler = detailToJob(card, { o: { smin: 2222, smax: 2222 } }, ar);
  assert.equal(filler.salary.max, null);
  const onlyMin = detailToJob(card, { o: { smin: 100, smax: 0 } }, ar);
  assert.equal(onlyMin.salary.min, null);
  const unknown = detailToJob(
    { ...card, title: 'Analista' },
    { o: { ld: 'Sumate al equipo.' } },
    ar,
  );
  assert.equal(unknown.isRemote, null);
});

const chromiumPath = findChromium(null);

test(
  'readSearchPage reads the fixture cards (headless, no network)',
  { skip: chromiumPath ? false : 'no Chromium installed' },
  async () => {
    const browser = await chromium.launch({
      executablePath: chromiumPath!,
      headless: true,
    });
    try {
      const page = await browser.newPage();
      await page.setContent(
        readFileSync(join(fixtures, 'computrabajo-cards.html'), 'utf8'),
      );
      const read = await page.evaluate(readSearchPage);
      assert.equal(read.empty, false);
      assert.equal(read.total, 65);
      assert.equal(read.cards.length, 3);
      const [first, , third] = read.cards;
      assert.equal(first?.id, '97E93A72D240E2DF61373E686DCF3405');
      assert.equal(first?.title.startsWith('Analista Funcional Ssr'), true);
      assert.equal(first?.company, 'Yel');
      assert.equal(first?.location, 'Córdoba, Córdoba');
      assert.equal(first?.age, 'Hace 16 horas');
      assert.ok(first?.href.startsWith('/ofertas-de-trabajo/'));
      assert.equal(third?.location, 'Retiro, Capital Federal');
      assert.deepEqual(third?.tags, ['Remoto']);
      assert.ok(third?.age?.startsWith('Hace'));

      await page.setContent(
        '<body>¡Ups! Parece que no hay ofertas para el empleo que buscas.</body>',
      );
      const none = await page.evaluate(readSearchPage);
      assert.deepEqual(
        [none.empty, none.hasHeading, none.cards.length],
        [true, false, 0],
      );
    } finally {
      await browser.close();
    }
  },
);

// --- source.fetch with a fake page and a fake detail server ---

function fakeBrowser(
  pages: {
    status?: number;
    heading?: boolean;
    empty?: boolean;
    total?: number;
    cards: RawCard[];
  }[],
  visited: string[],
): BrowserSession {
  let current = 0;
  const page = {
    goto: async (url: string) => {
      visited.push(url);
      current = visited.length - 1;
      return { status: () => pages[current]?.status ?? 200 };
    },
    evaluate: async () => {
      const p = pages[current] ?? { cards: [] };
      return {
        total: p.total ?? null,
        hasHeading: p.heading ?? true,
        empty: p.empty ?? false,
        cards: p.cards,
      };
    },
  };
  return {
    getPage: async () => page as never,
    open: async () => {},
    whenClosed: async () => {},
    close: async () => {},
  };
}

async function withDetailServer(
  fn: (base: string, requested: string[]) => Promise<void>,
) {
  const requested: string[] = [];
  const server = createServer((req, res) => {
    const id = /\/offer\/([^/]+)\//.exec(req.url ?? '')?.[1] ?? '';
    requested.push(id);
    if (id === 'BAD') {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(detail));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  try {
    await fn(
      `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
      requested,
    );
  } finally {
    server.close();
  }
}

function ctxFor(
  browser: BrowserSession,
  known: Record<string, Job> = {},
  hoursOld = 72,
): SourceContext {
  return {
    browser,
    settings: {
      platforms: ['computrabajo'],
      country: 'Argentina',
      city: '',
      resultsWanted: 20,
      hoursOld,
      llmTopN: 5,
      maxPagesPerQuery: 3,
      maxQueries: 6,
      companyBoards: [],
    },
    knownJob: (_source, id) => known[id] ?? null,
  };
}

const request = { queries: ['analista'], locations: ['Córdoba'] };
const instant = async () => {};

test('source.fetch: skips detail calls for known jobs, drops stale cards, reports a bad detail', async () => {
  await withDetailServer(async (base, requested) => {
    const known = detailToJob({ ...card, id: 'KNOWN' }, detail, ar);
    const visited: string[] = [];
    const browser = fakeBrowser(
      [
        {
          total: 4,
          cards: [
            { ...card, id: 'NEW' },
            { ...card, id: 'KNOWN' },
            { ...card, id: 'OLD', age: 'Hace 20 días' },
            { ...card, id: 'BAD' },
            { ...card, id: 'NEW' },
          ],
        },
      ],
      visited,
    );
    const source = createComputrabajoSource({
      detailBase: base,
      sleep: instant,
      now: FIXTURE_NOW,
    });
    const result = await source.fetch(
      request,
      ctxFor(browser, { KNOWN: known }),
    );

    assert.deepEqual(
      result.jobs.map((j) => j.sourceId),
      ['NEW', 'KNOWN'],
    );
    assert.deepEqual(requested, ['NEW', 'BAD']);
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0] as string, /status 404/);
    assert.deepEqual(visited, [
      'https://ar.computrabajo.com/trabajo-de-analista-en-cordoba',
    ]);
  });
});

test('source.fetch: pages until the reported total, and reports a block', async () => {
  await withDetailServer(async (base) => {
    const visited: string[] = [];
    const browser = fakeBrowser(
      [
        { total: 30, cards: [{ ...card, id: 'A' }] },
        { total: 30, cards: [{ ...card, id: 'B' }] },
      ],
      visited,
    );
    const source = createComputrabajoSource({
      detailBase: base,
      sleep: instant,
      now: FIXTURE_NOW,
    });
    const result = await source.fetch(request, ctxFor(browser));
    assert.deepEqual(
      result.jobs.map((j) => j.sourceId),
      ['A', 'B'],
    );
    assert.equal(visited.length, 2);
    assert.ok(visited[1]?.endsWith('?p=2'));

    const blocked = fakeBrowser([{ status: 403, cards: [] }], []);
    const result2 = await source.fetch(request, ctxFor(blocked));
    assert.deepEqual(result2.jobs, []);
    assert.match(result2.errors[0] as string, /blocked by the site/);

    const odd = fakeBrowser([{ heading: false, cards: [] }], []);
    const result3 = await source.fetch(request, ctxFor(odd));
    assert.match(result3.errors[0] as string, /unexpected page/);
  });
});

test('source.fetch: unsupported country is an error, not a crash', async () => {
  const source = createComputrabajoSource({ sleep: instant });
  const ctx = ctxFor(fakeBrowser([], []));
  ctx.settings.country = 'Atlantis';
  const result = await source.fetch(request, ctx);
  assert.match(result.errors[0] as string, /not supported/);
});

test('source.fetch: an empty result is not an error and retries with fewer words', async () => {
  await withDetailServer(async (base) => {
    const visited: string[] = [];
    const browser = fakeBrowser(
      [
        { heading: false, empty: true, cards: [] },
        { total: 1, cards: [{ ...card, id: 'A' }] },
      ],
      visited,
    );
    const source = createComputrabajoSource({
      detailBase: base,
      sleep: instant,
      now: FIXTURE_NOW,
    });
    const result = await source.fetch(
      { queries: ['Technical Project Manager Python'], locations: ['Córdoba'] },
      ctxFor(browser),
    );
    assert.deepEqual(result.errors, []);
    assert.deepEqual(
      result.jobs.map((j) => j.sourceId),
      ['A'],
    );
    assert.deepEqual(visited, [
      'https://ar.computrabajo.com/trabajo-de-technical-project-manager-python-en-cordoba',
      'https://ar.computrabajo.com/trabajo-de-technical-project-manager-en-cordoba',
    ]);
  });
});

test('source.fetch: shortened searches are remembered, and stop at two words', async () => {
  await withDetailServer(async (base) => {
    const visited: string[] = [];
    const browser = fakeBrowser(
      [
        { heading: false, empty: true, cards: [] },
        { total: 1, cards: [{ ...card, id: 'A' }] },
        { heading: false, empty: true, cards: [] },
        { heading: false, empty: true, cards: [] },
      ],
      visited,
    );
    const source = createComputrabajoSource({
      detailBase: base,
      sleep: instant,
      now: FIXTURE_NOW,
    });
    const result = await source.fetch(
      {
        queries: [
          'Project Manager Python',
          'Project Manager SQL',
          'Zzz Yyy Xxx',
        ],
        locations: ['Córdoba'],
      },
      ctxFor(browser),
    );
    assert.deepEqual(result.errors, []);
    // "project manager" is searched once and reused for the second query.
    assert.deepEqual(
      visited.map((u) => u.split('/trabajo-de-')[1]),
      [
        'project-manager-python-en-cordoba',
        'project-manager-en-cordoba',
        'project-manager-sql-en-cordoba',
        'zzz-yyy-xxx-en-cordoba',
        'zzz-yyy-en-cordoba',
      ],
    );
  });
});

test('source.fetch: a posting older than the window is dropped by its date; a page of known jobs ends the paging', async () => {
  await withDetailServer(async (base) => {
    // Three weeks after the fixture was renewed; this board looks back two.
    const late = createComputrabajoSource({
      detailBase: base,
      sleep: instant,
      now: () => Date.parse('2026-11-15T12:00:00'),
    });
    const old = await late.fetch(
      request,
      ctxFor(
        fakeBrowser(
          [{ total: 1, cards: [{ ...card, id: 'OLD', age: null }] }],
          [],
        ),
      ),
    );
    assert.deepEqual(old.jobs, []);
    assert.deepEqual(old.errors, []);

    const known = detailToJob({ ...card, id: 'K' }, detail, ar);
    const visited: string[] = [];
    const source = createComputrabajoSource({
      detailBase: base,
      sleep: instant,
      now: FIXTURE_NOW,
    });
    const result = await source.fetch(
      request,
      ctxFor(
        fakeBrowser(
          [
            { total: 60, cards: [{ ...card, id: 'K' }] },
            { total: 60, cards: [{ ...card, id: 'NEXT' }] },
          ],
          visited,
        ),
        { K: known },
      ),
    );
    assert.equal(visited.length, 1);
    assert.deepEqual(
      result.jobs.map((j) => j.sourceId),
      ['K'],
    );
  });
});

test('source.fetch: a renewed posting is current again, and unwanted titles cost no detail request', async () => {
  await withDetailServer(async (base, requested) => {
    const known = {
      ...detailToJob({ ...card, id: 'K' }, detail, ar),
      datePosted: '2026-08-01',
    };
    const visited: string[] = [];
    const noise = { ...card, id: 'X', title: 'Operario de Producción' };
    const source = createComputrabajoSource({
      detailBase: base,
      sleep: instant,
      now: FIXTURE_NOW,
    });
    const result = await source.fetch(request, {
      ...ctxFor(
        fakeBrowser(
          [
            { total: 90, cards: [{ ...card, id: 'K', age: 'Ayer' }, noise] },
            { total: 90, cards: [noise] },
            { total: 90, cards: [{ ...card, id: 'NEXT' }] },
          ],
          visited,
        ),
        { K: known },
      ),
      acceptTitle: (title) => title.includes('Analista'),
    });
    assert.deepEqual(
      result.jobs.map((j) => [j.sourceId, j.datePosted]),
      [['K', '2026-10-25']],
    );
    assert.deepEqual(requested, []);
    // The second page had nothing wanted, so the third was not opened.
    assert.equal(visited.length, 2);
  });
});
