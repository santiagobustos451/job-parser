import { getDb } from '../client.ts';
import { normalizeText, searchMatcher } from '../../domain/text.ts';
import { monthlyPay, payFacts } from '../../domain/job-facts.ts';
import { applyInfo } from '../../domain/apply.ts';
import type { ApplyMethod } from '../../domain/apply.ts';
import type { Job, StoredJob } from '../../jobs/types.ts';
import { syncApplication } from './applications.ts';

export type JobInsertResult = {
  jobId: number;
  isNew: boolean;
  /** Set when the new row repeats a job already saved: that job's id. */
  duplicateOf?: number;
};

/** Words that do not tell two companies apart. */
const COMPANY_NOISE =
  /\b(inc|llc|ltd|srl|s r l|sa|s a|sas|gmbh|corp|corporation|company|co|group|grupo|argentina|latam)\b/g;

/**
 * Company + title, normalized, or null when the company is unknown (a
 * confidential poster cannot be matched safely).
 */
export function dedupeKey(job: Pick<Job, 'company' | 'title'>): string | null {
  const clean = (text: string) =>
    normalizeText(text)
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  const company = clean(job.company ?? '')
    .replace(COMPANY_NOISE, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const title = clean(job.title).replace(/\s+/g, ' ').trim();
  if (!company || company === 'confidencial' || !title) return null;
  return `${company}|${title}`;
}

/** Postings this far apart are treated as different openings. */
const DUPLICATE_WINDOW_DAYS = 30;

function findOriginal(key: string, beforeId: number | null): number | null {
  const row = getDb()
    .prepare(
      `SELECT id FROM jobs
       WHERE dedupe_key = ? AND duplicate_of IS NULL
         AND (? IS NULL OR id < ?)
         AND created_at >= datetime('now', ?)
       ORDER BY id LIMIT 1`,
    )
    .get(key, beforeId, beforeId, `-${DUPLICATE_WINDOW_DAYS} days`) as
    { id: number } | undefined;
  return row?.id ?? null;
}

/**
 * Fills dedupe_key for rows saved before keys existed and marks their
 * duplicates. Cheap when nothing is missing.
 */
export function backfillDuplicates(): number {
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT id, company, title FROM jobs WHERE dedupe_key IS NULL ORDER BY id',
    )
    .all() as { id: number; company: string | null; title: string }[];
  let marked = 0;
  const setKey = db.prepare('UPDATE jobs SET dedupe_key = ? WHERE id = ?');
  const setDuplicate = db.prepare(
    'UPDATE jobs SET duplicate_of = ? WHERE id = ?',
  );
  for (const row of rows) {
    // An empty string marks "looked at, no key", so the row is not read again.
    const key = dedupeKey(row);
    setKey.run(key ?? '', row.id);
    if (!key) continue;
    const original = findOriginal(key, row.id);
    if (original !== null) {
      setDuplicate.run(original, row.id);
      marked++;
    }
  }
  return marked;
}

/** Other places the same job was found: its duplicates, or its original and siblings. */
export function listCopies(
  jobId: number,
): { id: number; source: string; url: string }[] {
  return getDb()
    .prepare(
      `SELECT id, source, url FROM jobs
       WHERE id != ? AND (
         duplicate_of = ?
         OR id = (SELECT duplicate_of FROM jobs WHERE id = ?)
         OR duplicate_of = (SELECT duplicate_of FROM jobs WHERE id = ?)
       )
       ORDER BY id`,
    )
    .all(jobId, jobId, jobId, jobId) as {
    id: number;
    source: string;
    url: string;
  }[];
}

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
  apply_method: ApplyMethod | null;
  apply_url: string | null;
  apply_email: string | null;
  apply_system: string | null;
};

/** Works out and saves how to apply for one job. */
function saveApplyInfo(
  jobId: number,
  job: Parameters<typeof applyInfo>[0],
): void {
  const info = applyInfo(job);
  getDb()
    .prepare(
      `UPDATE jobs SET apply_method = ?, apply_url = ?, apply_email = ?, apply_system = ?
       WHERE id = ?`,
    )
    .run(info.method, info.url, info.email, info.system, jobId);
}

/** Fills how to apply for jobs saved before it was recorded. */
export function backfillApplyInfo(): number {
  const rows = getDb()
    .prepare('SELECT * FROM jobs WHERE apply_method IS NULL')
    .all() as JobRow[];
  for (const row of rows) saveApplyInfo(row.id, toStoredJob(row));
  return rows.length;
}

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
    apply: {
      method: row.apply_method ?? 'unknown',
      url: row.apply_url ?? row.url,
      email: row.apply_email,
      system: row.apply_system,
    },
  };
}

/**
 * Insert a job unless `(source, sourceId)` already exists. Existing rows are
 * not refreshed.
 */
export function insertJob(job: Job): JobInsertResult {
  const db = getDb();

  const existing = db
    .prepare(
      'SELECT id, duplicate_of FROM jobs WHERE source = ? AND source_id = ? LIMIT 1',
    )
    .get(job.source, job.sourceId) as
    { id: number; duplicate_of: number | null } | undefined;

  if (existing) {
    return existing.duplicate_of === null
      ? { jobId: existing.id, isNew: false }
      : {
          jobId: existing.id,
          isNew: false,
          duplicateOf: existing.duplicate_of,
        };
  }

  const key = dedupeKey(job);
  const original = key ? findOriginal(key, null) : null;
  const result = db
    .prepare(
      `INSERT INTO jobs (
         source, source_id, title, company, location, url, direct_url,
         date_posted, description, is_remote,
         salary_min, salary_max, salary_currency, salary_interval,
         dedupe_key, duplicate_of
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
      key ?? '',
      original,
    ) as { id: number };
  saveApplyInfo(result.id, job);

  return original === null
    ? { jobId: result.id, isNew: true }
    : { jobId: result.id, isNew: true, duplicateOf: original };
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

/** Every saved job's links and text, to recognize one the user adds by link. */
export function listJobTexts(): {
  id: number;
  duplicateOf: number | null;
  title: string;
  company: string | null;
  description: string;
  createdAt: string;
  urls: string[];
}[] {
  const rows = getDb()
    .prepare(
      `SELECT id, duplicate_of, title, company, description, created_at, url, direct_url, apply_url
       FROM jobs ORDER BY id DESC`,
    )
    .all() as (JobRow & { duplicate_of: number | null })[];
  return rows.map((r) => ({
    id: r.id,
    duplicateOf: r.duplicate_of,
    title: r.title,
    company: r.company,
    description: r.description,
    createdAt: r.created_at,
    urls: [r.url, r.direct_url, r.apply_url].filter((u) => u !== null),
  }));
}

/**
 * Fills a saved job's description, date and remote flag from a later, fuller
 * read (assisted capture). Returns true when something changed.
 */
export function fillJobDetails(
  jobId: number,
  job: Pick<Job, 'description' | 'datePosted' | 'isRemote'>,
): boolean {
  const result = getDb()
    .prepare(
      `UPDATE jobs SET
         description = CASE WHEN length(?) > length(description) THEN ? ELSE description END,
         date_posted = COALESCE(date_posted, ?),
         is_remote = COALESCE(is_remote, ?)
       WHERE id = ?
         AND (length(?) > length(description)
              OR (date_posted IS NULL AND ? IS NOT NULL)
              OR (is_remote IS NULL AND ? IS NOT NULL))`,
    )
    .run(
      job.description,
      job.description,
      job.datePosted,
      job.isRemote === null ? null : Number(job.isRemote),
      jobId,
      job.description,
      job.datePosted,
      job.isRemote === null ? null : Number(job.isRemote),
    );
  if (Number(result.changes) === 0) return false;
  const saved = getJob(jobId);
  // A fuller description can name an address; a method already known stays.
  if (
    saved &&
    (saved.apply.method === 'unknown' || saved.apply.method === 'board')
  ) {
    saveApplyInfo(jobId, {
      ...saved,
      ...(saved.apply.method === 'board' ? { applyOnBoard: true } : {}),
    });
  }
  return true;
}

/** A posting older than this is archived unless it was found again since. */
export const ARCHIVE_AFTER_DAYS = 30;

/** Jobs the user acted on are never archived automatically. */
const UNTOUCHED = `NOT EXISTS (
  SELECT 1 FROM job_status s WHERE s.job_id = jobs.id
    AND (s.status IN ('interested', 'applied') OR s.rating != 0 OR s.notes != ''))`;

/** Archives old postings the user has not acted on. Returns how many. */
export function archiveOldJobs(): number {
  const result = getDb()
    .prepare(
      `UPDATE jobs SET archived_at = datetime('now')
       WHERE archived_at IS NULL
         AND MAX(COALESCE(date(date_posted), date(created_at)),
                 COALESCE(date(last_found_at), '')) < date('now', ?)
         AND ${UNTOUCHED}`,
    )
    .run(`-${ARCHIVE_AFTER_DAYS} days`);
  return Number(result.changes);
}

/** Archives the given jobs, except those the user acted on. Returns how many. */
export function archiveJobs(ids: number[]): number {
  const statement = getDb().prepare(
    `UPDATE jobs SET archived_at = datetime('now')
     WHERE id = ? AND archived_at IS NULL AND ${UNTOUCHED}`,
  );
  return ids.reduce((n, id) => n + Number(statement.run(id).changes), 0);
}

/** Brings an archived job back at the user's request. */
export function restoreJob(jobId: number): void {
  getDb()
    .prepare(
      "UPDATE jobs SET archived_at = NULL, last_found_at = datetime('now') WHERE id = ?",
    )
    .run(jobId);
}

export function isArchived(jobId: number): boolean {
  const row = getDb()
    .prepare('SELECT archived_at FROM jobs WHERE id = ?')
    .get(jobId) as { archived_at: string | null } | undefined;
  return row?.archived_at != null;
}

/**
 * Notes that a wanted posting was found again, which brings an archived job
 * back. An old posting does not count as current.
 */
export function markFound(jobId: number, datePosted: string | null): void {
  getDb()
    .prepare(
      `UPDATE jobs SET archived_at = NULL, last_found_at = datetime('now'),
         date_posted = CASE WHEN ? > COALESCE(date_posted, '') THEN ? ELSE date_posted END
       WHERE id = ? AND (? IS NULL OR date(?) >= date('now', ?))`,
    )
    .run(
      datePosted,
      datePosted,
      jobId,
      datePosted,
      datePosted,
      `-${ARCHIVE_AFTER_DAYS} days`,
    );
}

export function linkJobTarget(jobId: number, targetId: string): void {
  getDb()
    .prepare(
      'INSERT OR IGNORE INTO job_targets (job_id, target_id) VALUES (?, ?)',
    )
    .run(jobId, targetId);
}

export function unlinkJobTarget(jobId: number, targetId: string): void {
  getDb()
    .prepare('DELETE FROM job_targets WHERE job_id = ? AND target_id = ?')
    .run(jobId, targetId);
}

export type JobTargetRow = {
  job: StoredJob;
  status: JobStatus;
  detScore: number | null;
  llmScore: number | null;
  llmReason: string | null;
  scoredWithHash: string | null;
  archived: boolean;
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
       WHERE jt.target_id = ? AND j.duplicate_of IS NULL`,
    )
    .all(targetId) as (JobRow & {
    det_score: number | null;
    llm_score: number | null;
    llm_reason: string | null;
    scored_with_hash: string | null;
    archived_at: string | null;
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
    archived: row.archived_at !== null,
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

export type JobSort = 'score' | 'date' | 'pay' | 'remote' | 'applied';

/** ORDER BY for each sort. Built only from constants. Pay is sorted in code. */
const ORDER_BY: Record<JobSort, string> = {
  score: 'rank DESC, j.id DESC',
  date: 'j.date_posted DESC, j.id DESC',
  pay: 'rank DESC, j.id DESC',
  remote:
    'CASE j.is_remote WHEN 1 THEN 0 WHEN 0 THEN 2 ELSE 1 END, rank DESC, j.id DESC',
  applied: 'a.applied_on DESC, j.id DESC',
};

/** Foreign-currency pay first, then pesos, then unknown; within each, higher monthly pay first. */
function payOrder(job: StoredJob): [number, number] {
  const pay = payFacts(job);
  const group = pay.foreign ? 0 : pay.currency ? 1 : 2;
  return [group, -(monthlyPay(job) ?? 0)];
}

export type JobListFilters = {
  targetId?: string;
  status?: JobStatusValue;
  minScore?: number;
  /** True lists only archived jobs; otherwise they are left out. */
  archived?: boolean;
  /** Words to find in the title, company, place or description. */
  search?: string;
  /** Keeps only the jobs this says yes to (read in code, like the search). */
  keep?: (job: StoredJob) => boolean;
  sort: JobSort;
  limit: number;
  offset: number;
};

export type JobListItem = {
  job: Omit<StoredJob, 'description'>;
  /** Extra fields worked out from the full job (the list leaves the description out). */
  notes: Record<string, string>;
  status: JobStatus;
  /** For jobs marked applied: when, and how far it got. */
  application: {
    appliedOn: string;
    stage: string;
    stageChangedAt: string;
  } | null;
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
  const orderBy = ORDER_BY[filters.sort];
  // Pay is read from the text too, and the search ignores accents, so both
  // need every row; lists are small.
  const matches = searchMatcher(filters.search ?? '');
  const inCode =
    filters.sort === 'pay' || matches !== null || filters.keep !== undefined;

  const rows = getDb()
    .prepare(
      `SELECT j.*, jt.target_id, jt.det_score, jt.llm_score, jt.llm_reason,
              MAX(COALESCE(jt.rank, -1)) AS rank,
              COALESCE(s.status, 'new') AS st_status,
              COALESCE(s.rating, 0) AS st_rating,
              COALESCE(s.notes, '') AS st_notes,
              a.applied_on AS ap_on, a.stage AS ap_stage,
              a.stage_changed_at AS ap_changed
       FROM jobs j
       JOIN job_targets jt ON jt.job_id = j.id
       JOIN targets t ON t.id = jt.target_id
       LEFT JOIN job_status s ON s.job_id = j.id
       LEFT JOIN applications a ON a.job_id = j.id AND s.status = 'applied'
       WHERE j.duplicate_of IS NULL
         -- A disabled target's old scores count only for jobs the user acted on.
         AND (t.enabled = 1 OR jt.target_id = ? OR COALESCE(s.status, 'new') != 'new')
         AND (j.archived_at IS NOT NULL) = ?
         AND (? IS NULL OR jt.target_id = ?)
         AND (? IS NULL OR COALESCE(s.status, 'new') = ?)
         AND (? IS NULL OR COALESCE(jt.rank, -1) >= ?)
       GROUP BY j.id
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
    )
    .all(
      filters.targetId ?? null,
      filters.archived ? 1 : 0,
      filters.targetId ?? null,
      filters.targetId ?? null,
      filters.status ?? null,
      filters.status ?? null,
      filters.minScore ?? null,
      filters.minScore ?? null,
      inCode ? -1 : filters.limit,
      inCode ? 0 : filters.offset,
    ) as (JobRow & {
    target_id: string;
    det_score: number | null;
    llm_score: number | null;
    llm_reason: string | null;
    rank: number;
    st_status: JobStatusValue;
    st_rating: -1 | 0 | 1;
    st_notes: string;
    ap_on: string | null;
    ap_stage: string | null;
    ap_changed: string | null;
  })[];

  let ordered = rows;
  if (filters.keep) {
    const keep = filters.keep;
    ordered = ordered.filter((row) => keep(toStoredJob(row)));
  }
  if (filters.sort === 'pay') {
    ordered = ordered
      .map((row) => ({ row, key: payOrder(toStoredJob(row)) }))
      .sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1])
      .map((entry) => entry.row);
  }
  if (matches) {
    // Jobs named like the search come before those that only mention it.
    const head = (row: JobRow) =>
      [row.title, row.company, row.location].join(' ');
    const named = ordered.filter((row) => matches(head(row)));
    const mentioned = ordered.filter(
      (row) =>
        !matches(head(row)) && matches(`${head(row)} ${row.description}`),
    );
    ordered = [...named, ...mentioned];
  }
  if (inCode) {
    ordered = ordered.slice(filters.offset, filters.offset + filters.limit);
  }

  return ordered.map((row) => {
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
      application:
        row.ap_on !== null
          ? {
              appliedOn: row.ap_on,
              stage: row.ap_stage as string,
              stageChangedAt: row.ap_changed as string,
            }
          : null,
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

export type JobCounts = Record<JobStatusValue | 'archived', number>;

/** How many jobs each list holds; archived ones count apart. */
export function countJobs(targetId?: string): JobCounts {
  const rows = getDb()
    .prepare(
      `SELECT CASE WHEN j.archived_at IS NOT NULL THEN 'archived'
                   ELSE COALESCE(s.status, 'new') END AS kind,
              COUNT(DISTINCT j.id) AS n
       FROM jobs j
       JOIN job_targets jt ON jt.job_id = j.id
       JOIN targets t ON t.id = jt.target_id
       LEFT JOIN job_status s ON s.job_id = j.id
       WHERE j.duplicate_of IS NULL
         AND (t.enabled = 1 OR jt.target_id = ? OR COALESCE(s.status, 'new') != 'new')
         AND (? IS NULL OR jt.target_id = ?)
       GROUP BY kind`,
    )
    .all(targetId ?? null, targetId ?? null, targetId ?? null) as {
    kind: keyof JobCounts;
    n: number;
  }[];
  const counts: JobCounts = {
    new: 0,
    interested: 0,
    applied: 0,
    skipped: 0,
    archived: 0,
  };
  for (const row of rows) counts[row.kind] = row.n;
  return counts;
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
      `SELECT jt.target_id, jt.rank, jt.det_score, jt.llm_score, jt.llm_reason, jt.llm_model
       FROM job_targets jt JOIN targets t ON t.id = jt.target_id
       WHERE jt.job_id = ? AND t.enabled = 1 ORDER BY jt.rank DESC`,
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

/** Jobs with the pages an application may start from; active = the user is working on it. */
export function listApplyPages(): {
  id: number;
  title: string;
  company: string | null;
  urls: string[];
  hasDrafts: boolean;
  active: boolean;
}[] {
  const rows = getDb()
    .prepare(
      `SELECT j.id, j.title, j.company, j.url, j.direct_url, j.apply_url,
              COALESCE(s.status, 'new') AS status,
              (SELECT MAX(d.id) FROM documents d
               WHERE d.job_id = j.id AND d.kind IN ('resume', 'cover_letter')) AS draft
       FROM jobs j LEFT JOIN job_status s ON s.job_id = j.id
       WHERE j.duplicate_of IS NULL AND j.archived_at IS NULL
       ORDER BY draft DESC, s.updated_at DESC, j.id DESC`,
    )
    .all() as {
    id: number;
    title: string;
    company: string | null;
    url: string;
    direct_url: string | null;
    apply_url: string | null;
    status: JobStatusValue;
    draft: number | null;
  }[];
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    company: r.company,
    urls: [r.url, r.direct_url, r.apply_url].filter((u) => u !== null),
    hasDrafts: r.draft !== null,
    active:
      r.status === 'interested' || (r.draft !== null && r.status === 'new'),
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
  syncApplication(jobId, status.status === 'applied');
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
         AND j.duplicate_of IS NULL
         AND j.archived_at IS NULL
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
