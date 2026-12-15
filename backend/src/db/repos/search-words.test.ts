import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { before, test } from 'node:test';
import { fakeJob, fakeTarget } from '../../fixtures.ts';

process.env.JOB_PARSER_DB = join(
  mkdtempSync(join(tmpdir(), 'jp-words-')),
  'test.db',
);

// Imported after the DB path is set.
const { runMigrations } = await import('../migrate.ts');
const { DB_PATH } = await import('../client.ts');
const { insertJob, linkJobTarget, setDetScore, setJobStatus } =
  await import('./jobs.ts');
const { createTarget } = await import('./targets.ts');
const { createSearchRun } = await import('./searches.ts');
const { recordSearchWords, linkJobWord, wordStats } =
  await import('./search-words.ts');

before(async () => {
  await runMigrations(DB_PATH);
  const { id: _id, createdAt: _c, updatedAt: _u, ...input } = fakeTarget();
  createTarget('t1', input);
});

test('word stats: counts per word over runs, outcomes of the jobs each word found', () => {
  const empty = {
    scrape: true,
    llm: 'not_configured' as const,
    fetched: 0,
    sources: [],
    errors: [],
    targets: {},
  };
  const run1 = createSearchRun(empty);
  const run2 = createSearchRun(empty);

  const add = (sourceId: string, rank: number) => {
    const { jobId } = insertJob(
      fakeJob({
        source: 'linkedin',
        sourceId,
        title: `Developer ${sourceId}`,
        company: `Company ${sourceId}`,
        url: `https://jobs.example/${sourceId}`,
      }),
    );
    linkJobTarget(jobId, 't1');
    setDetScore(jobId, 't1', rank, rank);
    return jobId;
  };
  const a = add('a', 80);
  const b = add('b', 40);
  const c = add('c', 60);
  linkJobWord(a, 'linkedin', 'developer', 'Córdoba', run1);
  linkJobWord(b, 'linkedin', 'developer', 'Remote', run1);
  linkJobWord(a, 'linkedin', 'developer', 'Córdoba', run2); // already linked: ignored
  linkJobWord(c, 'linkedin', 'analyst', 'Córdoba', run2);
  setJobStatus(a, { status: 'interested', rating: 1, notes: '' });
  setJobStatus(b, { status: 'skipped', rating: -1, notes: '' });

  recordSearchWords(run1, [
    {
      source: 'linkedin',
      query: 'developer',
      location: 'Córdoba',
      fetched: 20,
      kept: 1,
      new: 1,
    },
    {
      source: 'linkedin',
      query: 'developer',
      location: 'Remote',
      fetched: 10,
      kept: 1,
      new: 1,
    },
    {
      source: 'remoteok',
      query: '',
      location: '',
      fetched: 5,
      kept: 0,
      new: 0,
    },
  ]);
  recordSearchWords(run2, [
    {
      source: 'linkedin',
      query: 'developer',
      location: 'Córdoba',
      fetched: 15,
      kept: 1,
      new: 0,
    },
    {
      source: 'linkedin',
      query: 'analyst',
      location: 'Córdoba',
      fetched: 8,
      kept: 1,
      new: 1,
    },
  ]);

  const stats = wordStats();
  const dev = stats.find((s) => s.query === 'developer');
  assert.deepEqual(
    { ...dev },
    {
      source: 'linkedin',
      query: 'developer',
      runs: 2,
      fetched: 45,
      kept: 3,
      new: 2,
      saved: 2,
      interested: 1,
      applied: 0,
      skipped: 1,
      goodMatch: 1,
      poorMatch: 1,
      avgScore: 60,
    },
  );
  const analyst = stats.find((s) => s.query === 'analyst');
  assert.equal(analyst?.saved, 1);
  assert.equal(analyst?.avgScore, 60);
  const feed = stats.find((s) => s.source === 'remoteok');
  assert.equal(feed?.query, '');
  assert.equal(feed?.saved, 0);
  assert.equal(stats[0]?.query, 'developer'); // most kept first
});
