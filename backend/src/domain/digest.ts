// Builds the notification digest: plain data in, Telegram-HTML blocks out.
import { escapeHtml, isWebUrl } from '../notify/telegram.ts';
import type { Button } from '../notify/telegram.ts';
import type { SourceReport } from '../jobs/source.ts';

export type DigestBlock = { text: string; buttons?: Button[] };

export type DigestJob = {
  id: number;
  title: string;
  company: string | null;
  location: string | null;
  url: string;
  isRemote: boolean | null;
  datePosted: string | null;
  salary: string | null;
  targetName: string;
  rank: number;
  reason: string | null;
  workMode: 'remote' | 'hybrid' | 'onsite' | null;
  /** Remote, but the posting does not say who can apply. */
  unclear: boolean;
  /** "by email", "on the company's site (Lever)"; null when unknown. */
  applyHow: string | null;
};

const BOARD_PROBLEM: Partial<Record<SourceReport['status'], string>> = {
  blocked: 'blocked',
  failed: 'failed',
  unavailable: 'not available',
  empty: 'returned no jobs',
};

/** The buttons of job `number` in a digest, read by runs/telegram-bot.ts. */
export function jobButtons(
  number: number,
  job: { id: number; url: string },
  skipped = false,
): Button[] {
  return [
    { text: `${number} · Prepare`, data: `p:${job.id}` },
    skipped
      ? { text: `${number} · Undo skip`, data: `u:${job.id}` }
      : { text: `${number} · Skip`, data: `s:${job.id}` },
    ...(isWebUrl(job.url) ? [{ text: `${number} · Open`, url: job.url }] : []),
  ];
}

function jobBlock(job: DigestJob, number: number): string {
  const mode = job.workMode
    ? { remote: 'Remote', hybrid: 'Hybrid', onsite: 'On-site' }[job.workMode]
    : null;
  const place = [job.location, mode].filter(Boolean).join(' · ');
  const lines = [
    `${number}. <b>${Math.round(job.rank)}</b> · <a href="${escapeHtml(job.url)}">${escapeHtml(job.title)}</a>`,
    escapeHtml([job.company, place].filter(Boolean).join(' — ')),
  ];
  const facts = [
    job.targetName,
    job.datePosted,
    job.salary,
    job.unclear ? 'check who can apply' : null,
    job.applyHow ? `apply ${job.applyHow}` : null,
  ].filter(Boolean);
  lines.push(`<i>${escapeHtml(facts.join(' · '))}</i>`);
  if (job.reason) lines.push(escapeHtml(job.reason));
  return lines.filter((line) => line !== '').join('\n');
}

/**
 * Blocks for one digest: a heading, one block per job (best first, already
 * cut to size by the caller), and a closing block for board problems.
 */
export function buildDigest(input: {
  jobs: DigestJob[];
  /** New jobs that were left out (below the score floor or beyond the size). */
  leftOut: number;
  /** Null when no search ran before this digest. */
  sources: SourceReport[] | null;
  searchError: string | null;
}): DigestBlock[] {
  const { jobs, leftOut } = input;
  const blocks: DigestBlock[] = [];
  const add = (text: string) => blocks.push({ text });
  if (jobs.length === 0) {
    add(
      leftOut > 0
        ? `No new jobs worth a look today (${leftOut} below your score floor).`
        : 'No new jobs today.',
    );
  } else {
    add(
      `<b>${jobs.length} new ${jobs.length === 1 ? 'job' : 'jobs'}</b>${leftOut > 0 ? ` (${leftOut} more in the app)` : ''}`,
    );
    jobs.forEach((job, i) =>
      blocks.push({
        text: jobBlock(job, i + 1),
        buttons: jobButtons(i + 1, job),
      }),
    );
  }

  const problems: string[] = [];
  if (input.searchError) {
    problems.push(`Search failed: ${escapeHtml(input.searchError)}`);
  }
  for (const source of input.sources ?? []) {
    const problem = BOARD_PROBLEM[source.status];
    if (problem) problems.push(`${escapeHtml(source.label)}: ${problem}`);
  }
  if (problems.length > 0) {
    add(`<i>Job boards</i>\n${problems.join('\n')}`);
  }
  return blocks;
}
