// Adds a job from a link the user pastes: read it, let them check it, save and rate it.
import { ApiError } from '../api/errors.ts';
import { readRenderedPage } from '../browser/session.ts';
import { getApplication } from '../db/repos/applications.ts';
import {
  dedupeKey,
  getJob,
  getJobBySource,
  getJobScores,
  getJobStatus,
  insertJob,
  isArchived,
  linkJobTarget,
  listJobTexts,
  markDigested,
  restoreJob,
  setJobStatus,
  unlinkJobTarget,
} from '../db/repos/jobs.ts';
import type { JobStatusValue } from '../db/repos/jobs.ts';
import { getProfile } from '../db/repos/profile.ts';
import type { StoredProfile } from '../db/repos/profile.ts';
import { listTargets } from '../db/repos/targets.ts';
import { remoteEligibility } from '../domain/filters/eligibility.ts';
import { filterJobs } from '../domain/filters/index.ts';
import { passesLocation } from '../domain/filters/location.ts';
import { passesTitleFilter } from '../domain/filters/title.ts';
import {
  day,
  identifyLink,
  linkKey,
  MIN_PAGE_TEXT,
  NO_SALARY,
  pageText,
  readStructured,
  readWithModel,
  sharedText,
} from '../domain/posting.ts';
import type { PostingDraft } from '../domain/posting.ts';
import { scoreTarget } from '../domain/scoring/score-target.ts';
import { normalizeText } from '../domain/text.ts';
import type { LLMProvider } from '../llm/provider.ts';
import { remoteFromText } from '../jobs/remote.ts';
import {
  detailUrl,
  parseDetail,
  parseTopCard,
} from '../jobs/sources/linkedin-parse.ts';
import { postedDate } from '../jobs/sources/linkedin-account-parse.ts';
import { BROWSER_UA, errorText } from '../jobs/sources/feed-util.ts';
import type { Job } from '../jobs/types.ts';
import type { Target } from '../types/target.ts';
import { placeWithMode } from './capture.ts';

export type SavedMatch = {
  jobId: number;
  title: string;
  company: string | null;
  status: JobStatusValue;
  appliedOn: string | null;
  archived: boolean;
};

export type ReadResult = {
  /** The job is already saved (this link, or another link to it). */
  known: SavedMatch | null;
  /** Another saved job that says much the same: maybe this one, reposted. */
  similar: SavedMatch | null;
  draft: PostingDraft | null;
  /** Things to know before saving, in words. */
  warnings: string[];
  /** Why the page could not be read, in words; the user can paste its text. */
  problem: string | null;
};

/** How pages are fetched; replaced in tests. */
export type PageReaders = {
  fetchPage: (url: string) => Promise<{ html: string; url: string }>;
  renderPage: typeof readRenderedPage;
};

export async function fetchPage(
  url: string,
): Promise<{ html: string; url: string }> {
  const res = await fetch(url, {
    headers: {
      'User-Agent': BROWSER_UA,
      Accept: 'text/html,application/xhtml+xml,*/*',
      'Accept-Language': 'es-AR,es;q=0.9,en;q=0.8',
    },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const type = res.headers.get('content-type') ?? '';
  if (!/html|^$/i.test(type)) throw new Error(`not a web page (${type})`);
  return { html: await res.text(), url: res.url || url };
}

const READERS: PageReaders = { fetchPage, renderPage: readRenderedPage };

function parseLink(value: unknown): string {
  const link = typeof value === 'string' ? value.trim() : '';
  try {
    const url = new URL(/^[a-z]+:/i.test(link) ? link : `https://${link}`);
    if (
      /^https?:$/.test(url.protocol) &&
      url.hostname.includes('.') &&
      link.length <= 3000
    ) {
      return url.href;
    }
  } catch {
    // falls through to the 400 below
  }
  throw new ApiError(
    400,
    'invalid_link',
    'That is not a web address. Copy the link from the address bar of the job page',
  );
}

function savedMatch(jobId: number): SavedMatch | null {
  const job = getJob(jobId);
  if (!job) return null;
  return {
    jobId,
    title: job.title,
    company: job.company,
    status: getJobStatus(jobId).status,
    appliedOn: getApplication(jobId)?.appliedOn ?? null,
    archived: isArchived(jobId),
  };
}

function findKnown(link: string): SavedMatch | null {
  const { source, sourceId } = identifyLink(link);
  const texts = listJobTexts();
  const id = getJobBySource(source, sourceId)?.id;
  const key = linkKey(link);
  const row = texts.find(
    (t) => t.id === id || t.urls.some((u) => linkKey(u) === key),
  );
  return row ? savedMatch(row.duplicateOf ?? row.id) : null;
}

/** Same title: part of the text is enough. Another title: nearly all of it, as one employer repeats itself. */
const SHARED_SAME_TITLE = 0.35;
const SHARED_OTHER_TITLE = 0.85;

function findSimilar(draft: PostingDraft): SavedMatch | null {
  const key = dedupeKey(draft);
  const title = normalizeText(draft.title).trim();
  let best: { id: number; share: number } | null = null;
  for (const row of listJobTexts()) {
    if (row.duplicateOf !== null) continue;
    const sameTitle = normalizeText(row.title).trim() === title;
    const share =
      key !== null && dedupeKey(row) === key
        ? 1
        : sharedText(draft.description, row.description);
    if (share < (sameTitle ? SHARED_SAME_TITLE : SHARED_OTHER_TITLE)) continue;
    // One the user applied to matters most.
    const applied = getJobStatus(row.id).status === 'applied' ? 1 : 0;
    if (!best || share + applied > best.share) {
      best = { id: row.id, share: share + applied };
    }
  }
  return best ? savedMatch(best.id) : null;
}

const MONTH_MS = 30 * 24 * 3600 * 1000;

function toJob(draft: PostingDraft): Job {
  const { source, sourceId, url } = identifyLink(draft.url);
  return {
    source,
    sourceId,
    url,
    title: draft.title,
    company: draft.company,
    location: placeWithMode(draft.location, draft.workMode),
    directUrl: draft.directUrl,
    datePosted: draft.datePosted,
    description: draft.description,
    isRemote: draft.workMode === null ? null : draft.workMode === 'remote',
    salary: draft.salary,
    ...(draft.applyOnBoard === null
      ? {}
      : { applyOnBoard: draft.applyOnBoard }),
  };
}

function warningsFor(
  draft: PostingDraft,
  closesOn: string | null,
  targets: Target[],
): string[] {
  const warnings: string[] = [];
  const today = new Date().toISOString().slice(0, 10);
  if (closesOn !== null && closesOn < today) {
    warnings.push(`The page says this job closed on ${closesOn}.`);
  } else if (
    draft.datePosted !== null &&
    Date.now() - Date.parse(draft.datePosted) > MONTH_MS
  ) {
    warnings.push(
      `First posted on ${draft.datePosted}, so it may be filled already.`,
    );
  }
  const job = toJob(draft);
  const fits = targets.map((t) => ({
    place: passesLocation(job, t),
    who: remoteEligibility(job, t.remoteRegions),
  }));
  if (fits.length === 0) return warnings;
  if (!draft.location && draft.workMode !== 'remote') {
    warnings.push('The page does not say where the job is.');
  } else if (fits.every((f) => f.who === 'not_eligible')) {
    warnings.push(
      'It looks limited to people in another place, or who speak another language.',
    );
  } else if (fits.every((f) => !f.place)) {
    warnings.push(
      draft.workMode === 'remote'
        ? 'It is marked as remote, but the place or the text does not match where you can work.'
        : draft.workMode === null
          ? 'The page does not say how you would work. If it is remote, choose Remote below; if not, it is outside the places you accept.'
          : 'It looks like an office job outside the places you accept.',
    );
  } else if (
    fits.every((f) => ['move', 'away', 'not_eligible'].includes(f.who))
  ) {
    warnings.push('It may require moving abroad.');
  }
  return warnings;
}

type Read = { draft: PostingDraft; closesOn: string | null };

async function readLinkedin(
  id: string,
  url: string,
  readers: PageReaders,
): Promise<Read | null> {
  const { html } = await readers.fetchPage(detailUrl(id));
  const top = parseTopCard(html);
  const detail = parseDetail(html);
  if (!top || !detail) return null;
  const remote = remoteFromText(
    `${top.title} ${top.location ?? ''}`,
    detail.description,
  );
  return {
    draft: {
      url,
      title: top.title,
      company: top.company,
      location: top.location,
      workMode: remote === null ? null : remote ? 'remote' : 'hybrid',
      datePosted: top.age ? postedDate(top.age, new Date()) : null,
      description: detail.description,
      salary: NO_SALARY,
      directUrl: detail.directUrl,
      applyOnBoard: detail.applyOnBoard ?? null,
    },
    closesOn: null,
  };
}

/** Reads the page: plain request first, then the browser window; structured data first, then the model. */
async function readPage(
  link: string,
  llm: LLMProvider | null,
  readers: PageReaders,
): Promise<Read | { problem: string }> {
  const { source, sourceId, url } = identifyLink(link);
  const reasons: string[] = [];
  if (source === 'linkedin') {
    try {
      const read = await readLinkedin(sourceId, url, readers);
      if (read) return read;
    } catch (error) {
      reasons.push(errorText(error));
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const ways = [
    () => readers.fetchPage(url),
    () =>
      readers.renderPage(
        url,
        (html) =>
          readStructured(html, url) !== null ||
          pageText(html).length >= MIN_PAGE_TEXT * 3,
      ),
  ];
  let text = '';
  for (const open of ways) {
    let html: string;
    try {
      ({ html } = await open());
    } catch (error) {
      reasons.push(errorText(error).split('\n')[0] as string);
      continue;
    }
    const structured = readStructured(html, url);
    if (structured) return structured;
    text = pageText(html);
    if (text.length < MIN_PAGE_TEXT) {
      reasons.push('the page showed almost no text');
      continue;
    }
    if (!llm) continue;
    try {
      const draft = await readWithModel(llm, text, url, today);
      if (draft) return { draft, closesOn: null };
      reasons.push('no single job posting on the page');
    } catch (error) {
      return {
        problem: `The everyday model could not read the page: ${errorText(error)}`,
      };
    }
  }
  console.log(`Could not read ${new URL(url).hostname}: ${reasons.join('; ')}`);
  return {
    problem:
      text.length >= MIN_PAGE_TEXT && !llm
        ? 'This page needs the everyday model to be read, and none is set. Add one in settings, or fill in the details yourself.'
        : 'The app could not read a job at this link. Some sites block automatic reading or ask you to sign in, or the job may be closed. Open the page, copy its text and paste it here.',
  };
}

/** Reads a link (or the text of its page, pasted by the user). Saves nothing. */
export async function readJobLink(
  body: { url: unknown; text?: unknown },
  llm: LLMProvider | null,
  readers: PageReaders = READERS,
): Promise<ReadResult> {
  const link = parseLink(body.url);
  const empty: ReadResult = {
    known: null,
    similar: null,
    draft: null,
    warnings: [],
    problem: null,
  };
  const known = findKnown(link);
  if (known) return { ...empty, known };

  const pasted = typeof body.text === 'string' ? body.text.trim() : '';
  let read: Read;
  if (pasted) {
    if (!llm) {
      return {
        ...empty,
        problem:
          'Reading pasted text needs the everyday model, and none is set. Add one in settings, or fill in the details yourself.',
      };
    }
    const today = new Date().toISOString().slice(0, 10);
    const { url } = identifyLink(link);
    try {
      const draft = await readWithModel(llm, pasted, url, today);
      if (!draft) {
        return {
          ...empty,
          problem: 'That text does not look like a job posting.',
        };
      }
      read = { draft, closesOn: null };
    } catch (error) {
      return {
        ...empty,
        problem: `The everyday model could not read the text: ${errorText(error)}`,
      };
    }
  } else {
    console.log(`Reading a job from ${new URL(link).hostname}`);
    const result = await readPage(link, llm, readers);
    if ('problem' in result) return { ...empty, problem: result.problem };
    read = result;
  }
  return {
    ...empty,
    draft: read.draft,
    similar: findSimilar(read.draft),
    warnings: warningsFor(
      read.draft,
      read.closesOn,
      listTargets().filter((t) => t.enabled),
    ),
  };
}

function parseDraft(body: Record<string, unknown>): PostingDraft {
  const text = (name: string, max: number): string | null => {
    const value = body[name];
    if (value === undefined || value === null) return null;
    if (typeof value !== 'string') {
      throw new ApiError(400, 'invalid_body', `"${name}" must be a string`);
    }
    return value.trim().slice(0, max) || null;
  };
  const title = text('title', 300);
  if (!title) throw new ApiError(400, 'invalid_body', 'The job needs a title');
  const mode = body.workMode ?? null;
  if (
    mode !== null &&
    !['remote', 'hybrid', 'onsite'].includes(mode as string)
  ) {
    throw new ApiError(
      400,
      'invalid_body',
      '"workMode" must be remote, hybrid, onsite or null',
    );
  }
  const posted = text('datePosted', 20);
  if (posted !== null && day(posted) !== posted) {
    throw new ApiError(400, 'invalid_body', '"datePosted" must be YYYY-MM-DD');
  }
  const pay = (body.salary ?? {}) as Record<string, unknown>;
  const amount = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) ? value : null;
  const word = (value: unknown) =>
    typeof value === 'string' && value ? value.slice(0, 20) : null;
  const direct = text('directUrl', 3000);
  return {
    url: parseLink(body.url),
    title,
    company: text('company', 300),
    location: text('location', 300),
    workMode: mode as PostingDraft['workMode'],
    datePosted: posted,
    description: text('description', 50_000) ?? '',
    salary: {
      min: amount(pay.min),
      max: amount(pay.max),
      currency: word(pay.currency),
      interval: word(pay.interval),
    },
    directUrl: direct === null ? null : parseLink(direct),
    applyOnBoard:
      typeof body.applyOnBoard === 'boolean' ? body.applyOnBoard : null,
  };
}

/**
 * Puts a job the user chose under the targets that want it, else those that
 * want its title, else the one whose keywords fit it best.
 */
async function linkTargets(
  jobId: number,
  job: Job,
  targets: Target[],
  profile: StoredProfile | null,
): Promise<void> {
  const wanting = targets.filter((t) => filterJobs([job], t).kept.length > 0);
  const fitting =
    wanting.length > 0
      ? wanting
      : targets.filter((t) => passesTitleFilter(job, t));
  for (const target of fitting.length > 0 ? fitting : targets) {
    linkJobTarget(jobId, target.id);
  }
  if (fitting.length > 0 || !profile) return;
  for (const target of targets) {
    await scoreTarget(target, profile, { llm: null, llmTopN: 0, jobId });
  }
  for (const other of getJobScores(jobId).slice(1)) {
    unlinkJobTarget(jobId, other.targetId);
  }
}

export type AddResult = {
  jobId: number;
  /** known: the same job was already saved, so this link was added to it. */
  state: 'new' | 'known';
  rank: number | null;
  rated: boolean;
};

/** Saves a job the user checked, always, and rates it at once. */
export async function addJob(
  body: Record<string, unknown>,
  llm: LLMProvider | null,
): Promise<AddResult> {
  const draft = parseDraft(body);
  const targets = listTargets().filter((t) => t.enabled);
  if (targets.length === 0) {
    throw new ApiError(
      409,
      'no_targets',
      'Add a job profile in Targets first: jobs are rated against it',
    );
  }
  const job = toJob(draft);
  const stored = insertJob(job);
  const jobId = stored.duplicateOf ?? stored.jobId;
  const isNew = stored.isNew && stored.duplicateOf === undefined;
  if (isArchived(jobId)) restoreJob(jobId);
  // The user picked it: it is never archived or sent to them as news.
  const status = getJobStatus(jobId);
  if (status.status === 'new' || status.status === 'skipped') {
    setJobStatus(jobId, { ...status, status: 'interested' });
  }
  markDigested([jobId]);

  const profile = getProfile();
  let rated = false;
  if (isNew || getJobScores(jobId).length === 0) {
    await linkTargets(jobId, job, targets, profile);
  }
  if (profile) {
    const ids = new Set(getJobScores(jobId).map((s) => s.targetId));
    for (const target of targets.filter((t) => ids.has(t.id))) {
      const result = await scoreTarget(target, profile, {
        llm,
        llmTopN: 1,
        jobId,
      });
      if (result.errors.length > 0) console.error(result.errors.join('; '));
    }
    rated = getJobScores(jobId).some((s) => s.llmScore !== null);
  }
  const scores = getJobScores(jobId);
  console.log(
    `Added "${job.title}"${job.company ? ` at ${job.company}` : ''}${isNew ? '' : ' (already in the list)'}`,
  );
  return {
    jobId,
    state: isNew ? 'new' : 'known',
    rank: scores[0]?.rank ?? null,
    rated,
  };
}
