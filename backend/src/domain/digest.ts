// Builds the notification digest: plain data in, Telegram-HTML blocks out.
import { escapeHtml, isWebUrl } from '../notify/telegram.ts';
import type { Keyboard, TelegramMessage } from '../notify/telegram.ts';
import type { SourceReport } from '../jobs/source.ts';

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
  /** Limited to a region the user does not live in. */
  away: boolean;
  /** An office job in a region the user would have to move to. */
  move: boolean;
  /** "by email", "on the company's site (Lever)"; null when unknown. */
  applyHow: string | null;
};

const BOARD_PROBLEM: Partial<Record<SourceReport['status'], string>> = {
  blocked: 'blocked',
  failed: 'failed',
  unavailable: 'not available',
  empty: 'returned no jobs',
};

/** The buttons under a digest job, read by runs/telegram-bot.ts. */
export function jobButtons(
  job: { id: number; url: string },
  skipped = false,
): Keyboard {
  if (skipped) return [[{ text: 'Skipped. Undo', data: `u:${job.id}` }]];
  return [
    [{ text: 'Prepare application', data: `p:${job.id}` }],
    [
      { text: 'Skip', data: `s:${job.id}` },
      ...(isWebUrl(job.url) ? [{ text: 'Open posting', url: job.url }] : []),
    ],
  ];
}

function jobText(job: DigestJob): string {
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
    job.away ? 'may require living there' : null,
    job.move ? 'requires moving there' : null,
    job.applyHow ? `apply ${job.applyHow}` : null,
  ].filter(Boolean);
  lines.push(`<i>${escapeHtml(facts.join(' · '))}</i>`);
  if (job.reason) lines.push(escapeHtml(job.reason));
  return lines.filter((line) => line !== '').join('\n');
}

/**
 * One digest: a title with the day, a message per job with its buttons (best
 * first, already cut to size by the caller), then a closing message with what
 * else waits in the app and any board problems. Only the last one makes a sound.
 * A day without jobs is a single message.
 */
export function buildDigest(input: {
  date: Date;
  jobs: DigestJob[];
  /** Other unread jobs in the app that reach the score floor. */
  waiting: number;
  /** Null when no search ran before this digest. */
  sources: SourceReport[] | null;
  searchError: string | null;
}): TelegramMessage[] {
  const { jobs, waiting } = input;
  const closing: string[] = [];
  const day = input.date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
  const title = `<b>━━━  ${day}  ━━━</b>\n${
    jobs.length === 0
      ? 'No new jobs worth a look today.'
      : `${jobs.length} new ${jobs.length === 1 ? 'job' : 'jobs'}`
  }`;
  if (jobs.length === 0) closing.push(title);
  if (waiting > 0) {
    closing.push(
      `${waiting} other ${waiting === 1 ? 'match is' : 'matches are'} waiting in the app.`,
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
    closing.push(
      `${closing.length ? '\n' : ''}<i>Job boards</i>\n${problems.join('\n')}`,
    );
  }
  if (closing.length === 0) closing.push("That's all for today.");
  return [
    ...(jobs.length > 0 ? [{ text: title, silent: true }] : []),
    ...jobs.map((job) => ({
      text: jobText(job),
      keyboard: jobButtons(job),
      silent: true,
    })),
    { text: closing.join('\n') },
  ];
}
