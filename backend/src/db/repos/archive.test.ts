import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { before, test } from 'node:test';
import { fakeJob, fakeTarget } from '../../fixtures.ts';

process.env.JOB_PARSER_DB = join(
  mkdtempSync(join(tmpdir(), 'jp-archive-')),
  'test.db',
);

// Imported after the DB path is set.
const { runMigrations } = await import('../migrate.ts');
const { DB_PATH } = await import('../client.ts');
const { computeRank } = await import('../../domain/scoring/deterministic.ts');
const jobs = await import('./jobs.ts');
const { createTarget } = await import('./targets.ts');
const { archiveWeakMoves } =
  await import('../../domain/scoring/score-target.ts');

const daysAgo = (n: number) =>
  new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

function add(sourceId: string, datePosted: string | null): number {
  const { jobId } = jobs.insertJob(
    fakeJob({ sourceId, title: `Developer ${sourceId}`, datePosted }),
  );
  jobs.linkJobTarget(jobId, 't1');
  return jobId;
}
const listed = (archived = false) =>
  jobs
    .listJobs({ sort: 'date', limit: 50, offset: 0, archived })
    .map((i) => i.job.id)
    .sort((a, b) => a - b);

before(async () => {
  await runMigrations(DB_PATH);
  const { id: _id, createdAt: _c, updatedAt: _u, ...input } = fakeTarget();
  createTarget('t1', input);
});

test('listing: scores of a disabled target do not surface', () => {
  const { id: _id, createdAt: _c, updatedAt: _u, ...input } = fakeTarget();
  createTarget('off', { ...input, enabled: false });
  const { jobId } = jobs.insertJob(
    fakeJob({ sourceId: 'off', title: 'Only in a disabled target' }),
  );
  jobs.linkJobTarget(jobId, 'off');
  jobs.setDetScore(jobId, 'off', 100, 100);
  assert.deepEqual(listed(), []);
  assert.deepEqual(jobs.getJobScores(jobId), []);
  jobs.setJobStatus(jobId, { status: 'applied', rating: 0, notes: '' });
  assert.deepEqual(listed(), [jobId]);
  jobs.setJobStatus(jobId, { status: 'new', rating: 0, notes: '' });
});

test('archive: old untouched jobs are hidden, marked ones stay, found ones return', () => {
  const recent = add('recent', daysAgo(2));
  const undated = add('undated', null);
  const old = add('old', daysAgo(45));
  const oldLiked = add('old-liked', daysAgo(45));
  jobs.setJobStatus(oldLiked, { status: 'interested', rating: 0, notes: '' });

  assert.equal(jobs.archiveOldJobs(), 1);
  assert.deepEqual(listed(), [recent, undated, oldLiked]);
  assert.deepEqual(listed(true), [old]);
  assert.equal(
    jobs.listUndigested().some((r) => r.job.id === old),
    false,
  );

  // The same stale posting does not count as current; a fresh copy does.
  jobs.markFound(old, daysAgo(45));
  assert.equal(jobs.isArchived(old), true);
  jobs.markFound(old, daysAgo(1));
  assert.equal(jobs.isArchived(old), false);
  assert.equal(jobs.archiveOldJobs(), 0);

  assert.equal(jobs.archiveJobs([recent, oldLiked]), 1);
  assert.deepEqual(listed(true), [recent]);
  jobs.restoreJob(recent);
  assert.deepEqual(listed(true), []);
});

test('jobs that need a move stay only when they are good enough', () => {
  const { id: _id, createdAt: _c, updatedAt: _u, ...input } = fakeTarget();
  const target = createTarget('abroad', {
    ...input,
    remoteRegions: ['Argentina', 'Europe'],
    onsiteCities: ['Córdoba'],
  });
  const office = (
    sourceId: string,
    location: string,
    det: number,
    llm: number | null,
  ) => {
    const { jobId } = jobs.insertJob(
      fakeJob({ sourceId, title: sourceId, location, isRemote: null }),
    );
    jobs.linkJobTarget(jobId, target.id);
    jobs.setDetScore(jobId, target.id, det, det);
    if (llm !== null) {
      const rank = computeRank(det, llm);
      jobs.setLlmScore(jobId, target.id, llm, '', 'h', rank, 'fake');
    }
    return jobId;
  };
  const strong = office('strong', 'Madrid, Spain', 80, 80);
  const weak = office('weak', 'Madrid, Spain', 90, 50);
  const unrated = office('unrated', 'Madrid, Spain', 80, null);
  const hopeless = office('hopeless', 'Madrid, Spain', 20, null);
  const home = office('home', 'Córdoba, Argentina', 30, 30);
  const liked = office('liked', 'Madrid, Spain', 30, 30);
  jobs.setJobStatus(liked, { status: 'interested', rating: 0, notes: '' });
  const gone = () =>
    [strong, weak, unrated, hopeless, home, liked].filter(jobs.isArchived);

  archiveWeakMoves([target], 'keep');
  assert.deepEqual(gone(), [weak]);
  archiveWeakMoves([target], 'keywords');
  assert.deepEqual(gone(), [weak, hopeless]);
  archiveWeakMoves([target], 'drop');
  assert.deepEqual(gone(), [weak, unrated, hopeless]);
});
