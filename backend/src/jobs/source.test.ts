import assert from 'node:assert/strict';
import test from 'node:test';
import { browserSession } from '../browser/session.ts';
import {
  fetchFromSources,
  getSource,
  listSources,
  queriesFor,
} from './source.ts';
import type { SourceContext } from './source.ts';

const ctx: SourceContext = {
  settings: {
    platforms: [],
    country: 'Argentina',
    city: '',
    resultsWanted: 5,
    hoursOld: 24,
    llmTopN: 5,
    maxPagesPerQuery: 3,
    maxQueries: 6,
    companyBoards: [],
  },
  browser: browserSession,
  knownJob: () => null,
};

test('registry: one source per JobSpy site, ids unique', () => {
  const ids = listSources().map((s) => s.id);
  assert.ok(ids.includes('indeed'));
  assert.ok(ids.includes('linkedin'));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(getSource('nope'), null);
});

test('fetchFromSources: unknown platforms add an error and do not throw', async () => {
  const finished: string[] = [];
  const result = await fetchFromSources(
    ['nope'],
    { queries: { base: ['x'], es: [] }, locations: ['y'] },
    ctx,
    (report) => finished.push(report.id),
  );
  assert.deepEqual(finished, ['nope']);
  assert.deepEqual(result.jobs, []);
  assert.deepEqual(result.errors, ['nope: unknown platform']);
  assert.equal(result.sources.length, 1);
  assert.equal(result.sources[0]?.status, 'unavailable');
  assert.equal(result.sources[0]?.jobs, 0);
});

test('queriesFor: language order, no repeats, and source defaults', () => {
  const sets = {
    base: ['Project Manager', 'Data Analyst'],
    es: ['gerente de proyectos', 'project manager'],
  };
  assert.deepEqual(queriesFor(sets, ['base']), [
    'Project Manager',
    'Data Analyst',
  ]);
  // Languages take turns, so a cap on the list keeps both.
  assert.deepEqual(queriesFor(sets, ['es', 'base']), [
    'gerente de proyectos',
    'Project Manager',
    'Data Analyst',
  ]);
  assert.deepEqual(queriesFor({ base: ['a b'], es: [] }, ['es']), []);
  // Boards are searched only in the languages they post in.
  assert.deepEqual(getSource('indeed')?.queryLanguages, ['es', 'base']);
  assert.deepEqual(getSource('linkedin')?.queryLanguages, ['base', 'es']);
  assert.deepEqual(getSource('computrabajo')?.queryLanguages, ['es']);
  assert.deepEqual(getSource('bumeran')?.queryLanguages, ['es']);
  assert.deepEqual(getSource('himalayas')?.queryLanguages, ['base']);
});
