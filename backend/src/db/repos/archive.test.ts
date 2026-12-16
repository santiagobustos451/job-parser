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
const jobs = await import('./jobs.ts');
const { createTarget } = await import('./targets.ts');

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
