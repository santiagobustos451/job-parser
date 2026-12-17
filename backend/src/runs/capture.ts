// Assisted capture: jobs read from pages the user browses (browser extension).
import { ApiError } from '../api/errors.ts';
import {
  fillJobDetails,
  getJobBySource,
  getJobScores,
  getJobStatus,
  insertJob,
  linkJobTarget,
  markFound,
} from '../db/repos/jobs.ts';
import type { JobStatusValue } from '../db/repos/jobs.ts';
import { getProfile } from '../db/repos/profile.ts';
import { listTargets } from '../db/repos/targets.ts';
import { filterJobs } from '../domain/filters/index.ts';
import {
  archiveWeakMoves,
  scoreTarget,
} from '../domain/scoring/score-target.ts';
import type { Job } from '../jobs/types.ts';

/** Boards the extension reads, with the source id each one's scanner uses. */
export const CAPTURE_SOURCES = [
  'linkedin',
  'indeed',
  'computrabajo',
  'bumeran',
] as const;
export type CaptureSource = (typeof CAPTURE_SOURCES)[number];

export type CapturedCard = {
  sourceId: string;
  title: string;
  company: string | null;
  location: string | null;
  url: string;
  datePosted: string | null;
  /** Empty when only the result card was read. */
  description: string;
  workMode: 'remote' | 'hybrid' | 'onsite' | null;
};

export type CaptureResult = {
  sourceId: string;
  /** new: saved now; known: already saved; skipped: no target wants it. */
  state: 'new' | 'known' | 'skipped';
  jobId: number | null;
  rank: number | null;
  status: JobStatusValue | null;
};

const MAX_CARDS = 100;

function text(
  value: unknown,
  field: string,
  max: number,
  required = false,
): string | null {
  if (value === undefined || value === null || value === '') {
    if (required)
      throw new ApiError(400, 'invalid_body', `"${field}" is required`);
    return null;
  }
  if (typeof value !== 'string') {
    throw new ApiError(400, 'invalid_body', `"${field}" must be a string`);
  }
  return value.trim().slice(0, max);
}

/** Validates the extension's body. */
export function parseCapture(body: unknown): {
  source: CaptureSource;
  cards: CapturedCard[];
} {
  if (typeof body !== 'object' || body === null) {
    throw new ApiError(400, 'invalid_body', 'Expected a JSON object');
  }
  const { source, jobs } = body as { source?: unknown; jobs?: unknown };
  if (!CAPTURE_SOURCES.includes(source as CaptureSource)) {
    throw new ApiError(
      400,
      'invalid_body',
      `"source" must be one of ${CAPTURE_SOURCES.join(', ')}`,
    );
  }
  if (!Array.isArray(jobs) || jobs.length > MAX_CARDS) {
    throw new ApiError(
      400,
      'invalid_body',
      `"jobs" must be a list of at most ${MAX_CARDS}`,
    );
  }
  const cards = jobs.map((raw, i): CapturedCard => {
    if (typeof raw !== 'object' || raw === null) {
      throw new ApiError(400, 'invalid_body', `jobs[${i}] must be an object`);
    }
    const r = raw as Record<string, unknown>;
    const url = text(r.url, `jobs[${i}].url`, 1000, true) as string;
    if (!/^https:\/\//.test(url)) {
      throw new ApiError(
        400,
        'invalid_body',
        `jobs[${i}].url must be an https link`,
      );
    }
    const mode = r.workMode;
    if (
      mode !== undefined &&
      mode !== null &&
      mode !== 'remote' &&
      mode !== 'hybrid' &&
      mode !== 'onsite'
    ) {
      throw new ApiError(
        400,
        'invalid_body',
        `jobs[${i}].workMode must be remote, hybrid or onsite`,
      );
    }
    const date = text(r.datePosted, `jobs[${i}].datePosted`, 10);
    if (date !== null && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new ApiError(
        400,
        'invalid_body',
        `jobs[${i}].datePosted must be YYYY-MM-DD`,
      );
    }
    return {
      sourceId: text(r.sourceId, `jobs[${i}].sourceId`, 200, true) as string,
      title: text(r.title, `jobs[${i}].title`, 300, true) as string,
      company: text(r.company, `jobs[${i}].company`, 200),
      location: text(r.location, `jobs[${i}].location`, 200),
      url,
      datePosted: date,
      description: text(r.description, `jobs[${i}].description`, 50_000) ?? '',
      workMode: (mode as CapturedCard['workMode']) ?? null,
    };
  });
  return { source: source as CaptureSource, cards };
}

/** The work mode is kept in the location text, where workMode() reads it. */
export function placeWithMode(
  location: string | null,
  mode: CapturedCard['workMode'],
): string | null {
  const label = { remote: 'Remote', hybrid: 'Hybrid', onsite: null }[
    mode ?? 'onsite'
  ];
  return label && !new RegExp(label, 'i').test(location ?? '')
    ? [location, label].filter(Boolean).join(' · ')
    : location;
}

function toJob(source: CaptureSource, card: CapturedCard): Job {
  return {
    source,
    sourceId: card.sourceId,
    title: card.title,
    company: card.company,
    location: placeWithMode(card.location, card.workMode),
    url: card.url,
    directUrl: null,
    datePosted: card.datePosted,
    description: card.description,
    isRemote: card.workMode === null ? null : card.workMode === 'remote',
    salary: { min: null, max: null, currency: null, interval: null },
  };
}

function describe(
  sourceId: string,
  state: CaptureResult['state'],
  jobId: number | null,
): CaptureResult {
  if (jobId === null)
    return { sourceId, state, jobId, rank: null, status: null };
  const ranks = getJobScores(jobId)
    .map((s) => s.rank)
    .filter((r): r is number => r !== null);
  return {
    sourceId,
    state,
    jobId,
    rank: ranks.length ? Math.max(...ranks) : null,
    status: getJobStatus(jobId).status,
  };
}

/**
 * Saves the jobs an enabled target wants, fills in descriptions read later,
 * and re-scores the touched targets (keyword score; AI ratings come with the
 * next search). Returns what the overlay shows for each card.
 */
export async function captureJobs(
  source: CaptureSource,
  cards: CapturedCard[],
): Promise<CaptureResult[]> {
  const targets = listTargets().filter((t) => t.enabled);
  const touched = new Set<string>();
  const states: {
    sourceId: string;
    state: CaptureResult['state'];
    jobId: number | null;
  }[] = [];

  for (const card of cards) {
    const job = toJob(source, card);
    const known = getJobBySource(source, card.sourceId);
    if (known) {
      if (fillJobDetails(known.id, job)) {
        for (const s of getJobScores(known.id)) touched.add(s.targetId);
      }
      if (targets.some((t) => filterJobs([job], t).kept.length > 0)) {
        markFound(known.id, job.datePosted ?? known.datePosted);
      }
      states.push({ sourceId: card.sourceId, state: 'known', jobId: known.id });
      continue;
    }
    const wanting = targets.filter((t) => filterJobs([job], t).kept.length > 0);
    if (wanting.length === 0) {
      states.push({ sourceId: card.sourceId, state: 'skipped', jobId: null });
      continue;
    }
    const stored = insertJob(job);
    const id = stored.duplicateOf ?? stored.jobId;
    for (const t of wanting) {
      linkJobTarget(id, t.id);
      touched.add(t.id);
    }
    states.push({
      sourceId: card.sourceId,
      state: stored.duplicateOf ? 'known' : 'new',
      jobId: id,
    });
  }

  const profile = getProfile();
  if (profile) {
    for (const target of targets.filter((t) => touched.has(t.id))) {
      await scoreTarget(target, profile, { llm: null, llmTopN: 0 });
    }
    // The model rates them in the next search; only hopeless ones go now.
    archiveWeakMoves(targets, 'keep');
  }
  return states.map((s) => describe(s.sourceId, s.state, s.jobId));
}
