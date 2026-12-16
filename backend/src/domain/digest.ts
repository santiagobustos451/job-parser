// Builds the notification digest: plain data in, Telegram-HTML blocks out.
import { escapeHtml } from '../notify/telegram.ts';
import type { SourceReport } from '../jobs/source.ts';

export type DigestJob = {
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

function jobBlock(job: DigestJob): string {
  const mode = job.workMode
    ? { remote: 'Remote', hybrid: 'Hybrid', onsite: 'On-site' }[job.workMode]
    : null;
  const place = [job.location, mode].filter(Boolean).join(' · ');
  const lines = [
    `<b>${Math.round(job.rank)}</b> · <a href="${escapeHtml(job.url)}">${escapeHtml(job.title)}</a>`,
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
}): string[] {
  const { jobs, leftOut } = input;
  const blocks: string[] = [];
  if (jobs.length === 0) {
    blocks.push(
      leftOut > 0
        ? `No new jobs worth a look today (${leftOut} below your score floor).`
        : 'No new jobs today.',
    );
  } else {
    blocks.push(
      `<b>${jobs.length} new ${jobs.length === 1 ? 'job' : 'jobs'}</b>${leftOut > 0 ? ` (${leftOut} more in the app)` : ''}`,
    );
    blocks.push(...jobs.map(jobBlock));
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
    blocks.push(`<i>Job boards</i>\n${problems.join('\n')}`);
  }
  return blocks;
}
