import type {
  FeedbackLanguage,
  InterviewKind,
  InterviewLanguage,
  InterviewQuestion,
  InterviewReview,
} from '../../domain/interview.ts';
import { getDb } from '../client.ts';

export type Interview = {
  id: number;
  jobId: number;
  kind: InterviewKind;
  language: InterviewLanguage;
  feedbackLanguage: FeedbackLanguage;
  model: string;
  questions: InterviewQuestion[];
  /** Null until the practice is finished. */
  review: InterviewReview | null;
  createdAt: string;
  finishedAt: string | null;
};

type Row = {
  id: number;
  job_id: number;
  kind: InterviewKind;
  language: InterviewLanguage;
  feedback_language: FeedbackLanguage;
  model: string;
  questions: string;
  review: string | null;
  created_at: string;
  finished_at: string | null;
};

const toInterview = (row: Row): Interview => ({
  id: row.id,
  jobId: row.job_id,
  kind: row.kind,
  language: row.language,
  feedbackLanguage: row.feedback_language,
  model: row.model,
  questions: JSON.parse(row.questions) as InterviewQuestion[],
  review: row.review ? (JSON.parse(row.review) as InterviewReview) : null,
  createdAt: row.created_at,
  finishedAt: row.finished_at,
});

export function insertInterview(
  interview: Omit<Interview, 'id' | 'review' | 'createdAt' | 'finishedAt'>,
): Interview {
  const row = getDb()
    .prepare(
      `INSERT INTO interviews (job_id, kind, language, feedback_language, model, questions)
       VALUES (?, ?, ?, ?, ?, ?) RETURNING *`,
    )
    .get(
      interview.jobId,
      interview.kind,
      interview.language,
      interview.feedbackLanguage,
      interview.model,
      JSON.stringify(interview.questions),
    ) as Row;
  return toInterview(row);
}

export function getInterview(id: number): Interview | null {
  const row = getDb()
    .prepare('SELECT * FROM interviews WHERE id = ?')
    .get(id) as Row | undefined;
  return row ? toInterview(row) : null;
}

/** Newest first. */
export function listInterviews(jobId: number): Interview[] {
  const rows = getDb()
    .prepare('SELECT * FROM interviews WHERE job_id = ? ORDER BY id DESC')
    .all(jobId) as Row[];
  return rows.map(toInterview);
}

export function saveQuestions(
  id: number,
  questions: InterviewQuestion[],
): void {
  getDb()
    .prepare('UPDATE interviews SET questions = ? WHERE id = ?')
    .run(JSON.stringify(questions), id);
}

export function saveReview(
  id: number,
  questions: InterviewQuestion[],
  review: InterviewReview,
): void {
  getDb()
    .prepare(
      `UPDATE interviews SET questions = ?, review = ?, finished_at = datetime('now') WHERE id = ?`,
    )
    .run(JSON.stringify(questions), JSON.stringify(review), id);
}

export function deleteInterview(id: number): boolean {
  return (
    getDb().prepare('DELETE FROM interviews WHERE id = ?').run(id).changes > 0
  );
}
