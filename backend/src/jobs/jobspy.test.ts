import assert from 'node:assert/strict';
import test from 'node:test';
import { expandCountry, fetchJobs, searchFor } from './jobspy.ts';
import { remoteFromText } from './remote.ts';

const config = {
  sites: ['indeed'],
  resultsWanted: 5,
  hoursOld: 24,
  country: 'argentina',
};

type Scrape = NonNullable<Parameters<typeof fetchJobs>[2]>;

function fakeScrape(answer: (options: Record<string, unknown>) => unknown): {
  scrape: Scrape;
  calls: Record<string, unknown>[];
} {
  const calls: Record<string, unknown>[] = [];
  const scrape = (async (options: Record<string, unknown>) => {
    calls.push(options);
    return answer(options);
  }) as unknown as Scrape;
  return { scrape, calls };
}

test('searchFor: Indeed remote becomes a country-wide search with "remoto"', () => {
  assert.deepEqual(
    searchFor(['indeed'], 'project manager', 'Remote', 'argentina'),
    {
      searchTerm: 'project manager remoto',
      location: 'Argentina',
    },
  );
  assert.deepEqual(searchFor(['indeed'], 'analista', 'Córdoba', 'argentina'), {
    searchTerm: 'analista',
    location: 'Córdoba',
  });
  assert.deepEqual(searchFor(['glassdoor'], 'x', 'Remote', 'argentina'), {
    searchTerm: 'x',
    location: 'Remote',
  });
});

test('expandCountry: a trailing country code becomes the country name', () => {
  assert.equal(
    expandCountry('Córdoba, X, AR', 'argentina'),
    'Córdoba, X, Argentina',
  );
  assert.equal(
    expandCountry('Córdoba, Argentina', 'argentina'),
    'Córdoba, Argentina',
  );
  assert.equal(expandCountry(null, 'argentina'), null);
});

test('remoteFromText: title words, explicit phrases, hybrid, unknown', () => {
  assert.equal(remoteFromText('QA Automation · Ssr · Remoto · ARG', ''), true);
  assert.equal(
    remoteFromText('Analista', 'Modalidad: remoto. Horario...'),
    true,
  );
  assert.equal(remoteFromText('Analista (híbrido)', 'trabajo remoto'), false);
  assert.equal(remoteFromText('Analista', 'Esquema híbrido en Córdoba'), false);
  assert.equal(
    remoteFromText('Analista', 'Modalidad: 2 días presenciales 3 remoto.'),
    false,
  );
  assert.equal(remoteFromText('Analista', 'Control remoto de equipos'), null);
});

test('fetchJobs: maps jobs, infers remote from text, expands the country', async () => {
  const { scrape, calls } = fakeScrape(() => ({
    jobs: [
      {
        site: 'indeed',
        id: 'in-1',
        title: 'Desarrollador Full Stack (Remoto)',
        company: 'Acme',
        location: 'Buenos Aires, B, AR',
        jobUrl: 'https://ar.indeed.com/viewjob?jk=1',
        description: 'Descripción',
      },
    ],
    meta: { sites: [{ site: 'indeed', status: 'ok', jobs: 1 }] },
  }));
  const result = await fetchJobs(
    { queries: ['desarrollador'], locations: ['Remote'] },
    config,
    scrape,
  );
  assert.deepEqual(result.errors, []);
  assert.equal(result.requests, 1);
  assert.equal(calls[0]!.searchTerm, 'desarrollador remoto');
  assert.equal(calls[0]!.location, 'Argentina');
  assert.equal(result.jobs[0]!.isRemote, true);
  assert.equal(result.jobs[0]!.location, 'Buenos Aires, B, Argentina');
});

test('fetchJobs: a board error the library swallowed is reported, and a block stops the rest', async () => {
  const { scrape, calls } = fakeScrape(() => ({
    jobs: [],
    meta: {
      sites: [
        {
          site: 'indeed',
          status: 'error',
          jobs: 0,
          error: { name: 'E', message: 'responded with HTTP 429 (blocked)' },
        },
      ],
    },
  }));
  const result = await fetchJobs(
    { queries: ['a', 'b'], locations: ['Córdoba'] },
    config,
    scrape,
  );
  assert.equal(calls.length, 1);
  assert.match(result.blocked ?? '', /429/);
  assert.match(result.errors[0]!, /"a" in "Córdoba": responded with HTTP 429/);
});
