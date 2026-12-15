// Builds the digest of jobs not yet reported, sends it, and marks them reported.
import { listUndigested, markDigested } from '../db/repos/jobs.ts';
import type { SearchRun } from '../db/repos/searches.ts';
import { getSettings } from '../db/repos/settings.ts';
import { listTargets } from '../db/repos/targets.ts';
import { buildDigest } from '../domain/digest.ts';
import type { DigestJob } from '../domain/digest.ts';
import { remoteEligibility } from '../domain/filters/eligibility.ts';
import type { StoredJob } from '../jobs/types.ts';
import { packMessages, sendTelegram } from '../notify/telegram.ts';

export type DigestResult = {
  /** The messages, as sent (or as they would be sent). */
  messages: string[];
  sent: boolean;
  included: number;
  leftOut: number;
};

function salaryText(salary: StoredJob['salary']): string | null {
  if (salary.min === null && salary.max === null) return null;
  const amounts = [salary.min, salary.max]
    .filter((n): n is number => n !== null)
    .map((n) => Math.round(n).toLocaleString('en-US'));
  return [
    [...new Set(amounts)].join('-'),
    salary.currency,
    salary.interval ? `per ${salary.interval}` : null,
  ]
    .filter(Boolean)
    .join(' ');
}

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
    return {
      title: row.job.title,
      company: row.job.company,
      location: row.job.location,
      url: row.job.url,
      isRemote: row.job.isRemote,
      datePosted: row.job.datePosted,
      salary: salaryText(row.job.salary),
      targetName: target?.name ?? row.targetId,
      rank: row.rank ?? 0,
      reason: row.llmReason,
      unclear:
        remoteEligibility(row.job, target?.remoteRegions ?? []) === 'unclear',
    };
  });

  const progress = options.run?.progress;
  const messages = packMessages(
    buildDigest({
      jobs,
      leftOut: rows.length - picked.length,
      sources: progress && 'sources' in progress ? progress.sources : null,
      searchError:
        options.run?.state === 'failed'
          ? (options.run.error ?? 'unknown error')
          : null,
    }),
  );

  const result = {
    messages,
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
