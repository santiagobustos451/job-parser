// Builds the digest of jobs not yet reported, sends it, and marks them reported.
import { listJobs, listUndigested, markDigested } from '../db/repos/jobs.ts';
import type { SearchRun } from '../db/repos/searches.ts';
import { getSettings } from '../db/repos/settings.ts';
import { listTargets } from '../db/repos/targets.ts';
import { applyLabel } from '../domain/apply.ts';
import { buildDigest } from '../domain/digest.ts';
import type { DigestJob } from '../domain/digest.ts';
import { remoteEligibility } from '../domain/filters/eligibility.ts';
import { payFacts, workMode } from '../domain/job-facts.ts';
import { sendTelegram } from '../notify/telegram.ts';

export type DigestResult = {
  /** The messages, as sent (or as they would be sent). */
  messages: string[];
  sent: boolean;
  included: number;
  leftOut: number;
};

/**
 * `run` is the search that just finished, or null when the digest is sent on
 * its own. With `dryRun`, or when Telegram is not set up, nothing is sent and
 * no job is marked, so the next digest still has them.
 */
export async function sendDigest(options: {
  run: SearchRun | null;
  dryRun?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<DigestResult> {
  const { notify } = getSettings();
  const targets = new Map(listTargets().map((t) => [t.id, t]));
  const rows = listUndigested();
  const picked = rows
    .filter((row) => (row.rank ?? 0) >= notify.minScore)
    .slice(0, notify.digestSize);

  const jobs: DigestJob[] = picked.map((row) => {
    const target = targets.get(row.targetId);
    const eligibility = remoteEligibility(row.job, target?.remoteRegions ?? []);
    return {
      id: row.job.id,
      title: row.job.title,
      company: row.job.company,
      location: row.job.location,
      url: row.job.url,
      isRemote: row.job.isRemote,
      datePosted: row.job.datePosted,
      salary: payFacts(row.job).text,
      workMode: workMode(row.job),
      targetName: target?.name ?? row.targetId,
      rank: row.rank ?? 0,
      reason: row.llmReason,
      applyHow: applyLabel(row.job.apply),
      unclear: eligibility === 'unclear',
      away: eligibility === 'away',
      move: eligibility === 'move',
    };
  });

  // Everything still unread, not only today's: earlier jobs wait there too.
  const unread = listJobs({
    status: 'new',
    minScore: notify.minScore,
    sort: 'score',
    limit: -1,
    offset: 0,
  });
  const sending = new Set(picked.map((row) => row.job.id));

  const progress = options.run?.progress;
  const messages = buildDigest({
    date: new Date(),
    jobs,
    waiting: unread.filter((item) => !sending.has(item.job.id)).length,
    sources: progress && 'sources' in progress ? progress.sources : null,
    searchError:
      options.run?.state === 'failed'
        ? (options.run.error ?? 'unknown error')
        : null,
  });

  const result = {
    messages: messages.map((m) => m.text),
    sent: false,
    included: picked.length,
    leftOut: rows.length - picked.length,
  };
  if (options.dryRun || !notify.telegramToken || !notify.telegramChatId) {
    return result;
  }
  await sendTelegram(
    { token: notify.telegramToken, chatId: notify.telegramChatId },
    messages,
    options.fetchImpl,
  );
  // Everything considered is marked, so jobs left out do not pile up into later digests.
  markDigested(rows.map((row) => row.job.id));
  return { ...result, sent: true };
}
