import { getDb } from '../client.ts';
import type { Job, StoredJob } from '../../jobs/types.ts';

export type JobInsertResult = {
  jobId: number;
  isNew: boolean;
};

type JobRow = {
  id: number;
  source: string;
  source_id: string | null;
  title: string;
  company: string | null;
  location: string | null;
  url: string;
  direct_url: string | null;
  date_posted: string | null;
  description: string;
  is_remote: number | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string | null;
  salary_interval: string | null;
  created_at: string;
};

export function toStoredJob(row: JobRow): StoredJob {
  return {
    id: row.id,
    source: row.source,
    sourceId: row.source_id,
    title: row.title,
    company: row.company,
    location: row.location,
    url: row.url,
    directUrl: row.direct_url,
    datePosted: row.date_posted,
    description: row.description,
    isRemote: row.is_remote === null ? null : row.is_remote === 1,
    salary: {
      min: row.salary_min,
      max: row.salary_max,
      currency: row.salary_currency,
      interval: row.salary_interval,
    },
    createdAt: row.created_at,
  };
}

/**
 * Insert a job unless `(source, sourceId)` already exists. Existing rows are
 * not refreshed.
 */
export function insertJob(job: Job): JobInsertResult {
  const db = getDb();

  const existing = db
    .prepare('SELECT id FROM jobs WHERE source = ? AND source_id = ? LIMIT 1')
    .get(job.source, job.sourceId) as { id: number } | undefined;

  if (existing) {
    return { jobId: existing.id, isNew: false };
  }

  const result = db
    .prepare(
      `INSERT INTO jobs (
         source, source_id, title, company, location, url, direct_url,
         date_posted, description, is_remote,
         salary_min, salary_max, salary_currency, salary_interval
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       RETURNING id`,
    )
    .get(
      job.source,
      job.sourceId,
      job.title,
      job.company,
      job.location,
      job.url,
      job.directUrl,
      job.datePosted,
      job.description,
      job.isRemote === null ? null : job.isRemote ? 1 : 0,
      job.salary.min,
      job.salary.max,
      job.salary.currency,
      job.salary.interval,
    ) as { id: number };

  return { jobId: result.id, isNew: true };
}

export function getJob(id: number): StoredJob | null {
  const row = getDb().prepare('SELECT * FROM jobs WHERE id = ?').get(id) as
    JobRow | undefined;
  return row ? toStoredJob(row) : null;
}

export function getJobBySource(
  source: string,
  sourceId: string,
): StoredJob | null {
  const row = getDb()
    .prepare('SELECT * FROM jobs WHERE source = ? AND source_id = ? LIMIT 1')
    .get(source, sourceId) as JobRow | undefined;
  return row ? toStoredJob(row) : null;
}

export function linkJobTarget(jobId: number, targetId: string): void {
  getDb()
    .prepare(
      'INSERT OR IGNORE INTO job_targets (job_id, target_id) VALUES (?, ?)',
    )
    .run(jobId, targetId);
}

export type JobTargetRow = {
  job: StoredJob;
  status: JobStatus;
  detScore: number | null;
  llmScore: number | null;
  llmReason: string | null;
  scoredWithHash: string | null;
};

export type JobStatusValue = 'new' | 'interested' | 'skipped' | 'applied';

export type JobStatus = {
  status: JobStatusValue;
  rating: -1 | 0 | 1;
  notes: string;
};

const DEFAULT_STATUS: JobStatus = { status: 'new', rating: 0, notes: '' };

/** All jobs linked to a target, with their score state and user status. */
export function listTargetJobs(targetId: string): JobTargetRow[] {
  const rows = getDb()
    .prepare(
      `SELECT j.*, jt.det_score, jt.llm_score, jt.llm_reason, jt.scored_with_hash,
              s.status AS st_status, s.rating AS st_rating, s.notes AS st_notes
       FROM job_targets jt
       JOIN jobs j ON j.id = jt.job_id
       LEFT JOIN job_status s ON s.job_id = j.id
       WHERE jt.target_id = ?`,
    )
    .all(targetId) as (JobRow & {
    det_score: number | null;
    llm_score: number | null;
    llm_reason: string | null;
    scored_with_hash: string | null;
    st_status: JobStatusValue | null;
    st_rating: -1 | 0 | 1 | null;
    st_notes: string | null;
  })[];

  return rows.map((row) => ({
    job: toStoredJob(row),
    status: row.st_status
      ? {
          status: row.st_status,
          rating: row.st_rating ?? 0,
          notes: row.st_notes ?? '',
        }
      : DEFAULT_STATUS,
    detScore: row.det_score,
    llmScore: row.llm_score,
    llmReason: row.llm_reason,
    scoredWithHash: row.scored_with_hash,
  }));
}

export function setDetScore(
  jobId: number,
  targetId: string,
  detScore: number,
  rank: number,
): void {
  getDb()
    .prepare(
      'UPDATE job_targets SET det_score = ?, rank = ? WHERE job_id = ? AND target_id = ?',
    )
    .run(detScore, rank, jobId, targetId);
}

export function setLlmScore(
  jobId: number,
  targetId: string,
  llmScore: number,
  llmReason: string,
  hash: string,
  rank: number,
  model: string,
): void {
  getDb()
    .prepare(
      `UPDATE job_targets SET llm_score = ?, llm_reason = ?, scored_with_hash = ?, rank = ?, llm_model = ?
       WHERE job_id = ? AND target_id = ?`,
    )
    .run(llmScore, llmReason, hash, rank, model, jobId, targetId);
}

// --- Listing for the API ---

export type JobListFilters = {
  targetId?: string;
  status?: JobStatusValue;
  minScore?: number;
  sort: 'score' | 'date';
  limit: number;
  offset: number;
};

export type JobListItem = {
  job: Omit<StoredJob, 'description'>;
  /** Extra fields worked out from the full job (the list leaves the description out). */
  notes: Record<string, string>;
  status: JobStatus;
  best: {
    targetId: string;
    rank: number | null;
    detScore: number | null;
    llmScore: number | null;
    llmReason: string | null;
  };
};

export function listJobs(
  filters: JobListFilters,
  annotate: (
    job: StoredJob,
    targetId: string,
  ) => Record<string, string> = () => ({}),
): JobListItem[] {
  const orderBy =
    filters.sort === 'date'
      ? 'j.date_posted DESC, j.id DESC'
      : 'rank DESC, j.id DESC';

  const rows = getDb()
    .prepare(
      `SELECT j.*, jt.target_id, jt.det_score, jt.llm_score, jt.llm_reason,
              MAX(COALESCE(jt.rank, -1)) AS rank,
              COALESCE(s.status, 'new') AS st_status,
              COALESCE(s.rating, 0) AS st_rating,
              COALESCE(s.notes, '') AS st_notes
       FROM jobs j
       JOIN job_targets jt ON jt.job_id = j.id
       LEFT JOIN job_status s ON s.job_id = j.id
       WHERE (? IS NULL OR jt.target_id = ?)
         AND (? IS NULL OR COALESCE(s.status, 'new') = ?)
         AND (? IS NULL OR COALESCE(jt.rank, -1) >= ?)
       GROUP BY j.id
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
    )
    .all(
      filters.targetId ?? null,
      filters.targetId ?? null,
      filters.status ?? null,
      filters.status ?? null,
      filters.minScore ?? null,
      filters.minScore ?? null,
      filters.limit,
      filters.offset,
    ) as (JobRow & {
    target_id: string;
    det_score: number | null;
    llm_score: number | null;
    llm_reason: string | null;
    rank: number;
    st_status: JobStatusValue;
    st_rating: -1 | 0 | 1;
    st_notes: string;
  })[];

  return rows.map((row) => {
    const full = toStoredJob(row);
    const { description: _description, ...job } = full;
    return {
      job,
      notes: annotate(full, row.target_id),
      status: {
        status: row.st_status,
        rating: row.st_rating,
        notes: row.st_notes,
      },
      best: {
        targetId: row.target_id,
        rank: row.rank < 0 ? null : row.rank,
        detScore: row.det_score,
        llmScore: row.llm_score,
        llmReason: row.llm_reason,
      },
    };
  });
}

export type JobTargetScore = {
  targetId: string;
  rank: number | null;
  detScore: number | null;
  llmScore: number | null;
  llmReason: string | null;
  /** Label of the model that rated it, e.g. "Groq / openai/gpt-oss-20b". */
  llmModel: string | null;
};

export function getJobScores(jobId: number): JobTargetScore[] {
  const rows = getDb()
    .prepare(
      `SELECT target_id, rank, det_score, llm_score, llm_reason, llm_model
       FROM job_targets WHERE job_id = ? ORDER BY rank DESC`,
    )
    .all(jobId) as {
    target_id: string;
    rank: number | null;
    det_score: number | null;
    llm_score: number | null;
    llm_reason: string | null;
    llm_model: string | null;
  }[];
  return rows.map((r) => ({
    targetId: r.target_id,
    rank: r.rank,
    detScore: r.det_score,
    llmScore: r.llm_score,
    llmReason: r.llm_reason,
    llmModel: r.llm_model,
  }));
}

export function getJobStatus(jobId: number): JobStatus {
  const row = getDb()
    .prepare('SELECT status, rating, notes FROM job_status WHERE job_id = ?')
    .get(jobId) as JobStatus | undefined;
  return row
    ? { status: row.status, rating: row.rating, notes: row.notes }
    : DEFAULT_STATUS;
}

export function setJobStatus(jobId: number, status: JobStatus): void {
  getDb()
    .prepare(
      `INSERT INTO job_status (job_id, status, rating, notes) VALUES (?, ?, ?, ?)
       ON CONFLICT(job_id) DO UPDATE SET status = excluded.status,
         rating = excluded.rating, notes = excluded.notes, updated_at = datetime('now')`,
    )
    .run(jobId, status.status, status.rating, status.notes);
}

export type UndigestedRow = {
  job: StoredJob;
  targetId: string;
  rank: number | null;
  llmReason: string | null;
};

/**
 * Jobs no digest has considered yet, with their best-ranked enabled target.
 * Skipped jobs are left out. Best first.
 */
export function listUndigested(): UndigestedRow[] {
  const rows = getDb()
    .prepare(
      `SELECT j.*, jt.target_id, jt.llm_reason,
              MAX(COALESCE(jt.rank, -1)) AS rank
       FROM jobs j
       JOIN job_targets jt ON jt.job_id = j.id
       JOIN targets t ON t.id = jt.target_id AND t.enabled = 1
       LEFT JOIN job_status s ON s.job_id = j.id
       WHERE j.digested_at IS NULL
         AND COALESCE(s.status, 'new') != 'skipped'
       GROUP BY j.id
       ORDER BY rank DESC, j.id DESC`,
    )
    .all() as (JobRow & {
    target_id: string;
    llm_reason: string | null;
    rank: number;
  })[];
  return rows.map((row) => ({
    job: toStoredJob(row),
    targetId: row.target_id,
    rank: row.rank < 0 ? null : row.rank,
    llmReason: row.llm_reason,
  }));
}

export function markDigested(jobIds: number[]): void {
  const statement = getDb().prepare(
    "UPDATE jobs SET digested_at = datetime('now') WHERE id = ?",
  );
  for (const id of jobIds) statement.run(id);
}
