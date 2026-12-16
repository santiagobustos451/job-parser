import { getDb } from '../client.ts';

export const STAGES = [
  'applied',
  'replied',
  'interview',
  'offer',
  'rejected',
] as const;
export type Stage = (typeof STAGES)[number];

export type Application = {
  /** Day the application was sent, YYYY-MM-DD. */
  appliedOn: string;
  stage: Stage;
  stageChangedAt: string;
  /** The exact saved documents that were sent; null when not recorded. */
  resumeDocumentId: number | null;
  coverLetterDocumentId: number | null;
};

type Row = {
  applied_on: string;
  stage: Stage;
  stage_changed_at: string;
  resume_document_id: number | null;
  cover_letter_document_id: number | null;
};

const toApplication = (row: Row): Application => ({
  appliedOn: row.applied_on,
  stage: row.stage,
  stageChangedAt: row.stage_changed_at,
  resumeDocumentId: row.resume_document_id,
  coverLetterDocumentId: row.cover_letter_document_id,
});

export function getApplication(jobId: number): Application | null {
  const row = getDb()
    .prepare('SELECT * FROM applications WHERE job_id = ?')
    .get(jobId) as Row | undefined;
  return row ? toApplication(row) : null;
}

/**
 * Keeps the log in step with a job's status: marking it applied logs today;
 * taking the mark back removes an entry nothing was recorded on.
 */
export function syncApplication(jobId: number, applied: boolean): void {
  getDb()
    .prepare(
      applied
        ? `INSERT OR IGNORE INTO applications (job_id, applied_on)
           VALUES (?, date('now', 'localtime'))`
        : `DELETE FROM applications WHERE job_id = ? AND stage = 'applied'
             AND resume_document_id IS NULL AND cover_letter_document_id IS NULL`,
    )
    .run(jobId);
}

export function updateApplication(
  jobId: number,
  next: Omit<Application, 'stageChangedAt'>,
): void {
  getDb()
    .prepare(
      `UPDATE applications SET
         stage_changed_at = CASE WHEN stage = ? THEN stage_changed_at ELSE datetime('now') END,
         applied_on = ?, stage = ?, resume_document_id = ?, cover_letter_document_id = ?
       WHERE job_id = ?`,
    )
    .run(
      next.stage,
      next.appliedOn,
      next.stage,
      next.resumeDocumentId,
      next.coverLetterDocumentId,
      jobId,
    );
}

export type ApplicationListItem = Application & {
  jobId: number;
  title: string;
  company: string | null;
  source: string;
  notes: string;
};

/** Jobs marked applied, most recent application first. */
export function listApplications(): ApplicationListItem[] {
  const rows = getDb()
    .prepare(
      `SELECT a.*, j.title, j.company, j.source, s.notes
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       JOIN job_status s ON s.job_id = a.job_id AND s.status = 'applied'
       ORDER BY a.applied_on DESC, a.job_id DESC`,
    )
    .all() as (Row & {
    job_id: number;
    title: string;
    company: string | null;
    source: string;
    notes: string;
  })[];
  return rows.map((row) => ({
    ...toApplication(row),
    jobId: row.job_id,
    title: row.title,
    company: row.company,
    source: row.source,
    notes: row.notes,
  }));
}
