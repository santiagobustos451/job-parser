// Counts for the Stats page: what each board and target produced, and what the user did with it.
import { getDb } from '../client.ts';

export type OutcomeCounts = {
  /** Jobs saved (duplicates of other jobs not counted). */
  saved: number;
  /** Considered for a daily digest. */
  digested: number;
  interested: number;
  applied: number;
  skipped: number;
  goodMatch: number;
  poorMatch: number;
};

type Row = OutcomeCounts & { key: string };

const OUTCOMES = `COUNT(DISTINCT j.id) AS saved,
  COUNT(DISTINCT CASE WHEN j.digested_at IS NOT NULL THEN j.id END) AS digested,
  COUNT(DISTINCT CASE WHEN s.status = 'interested' THEN j.id END) AS interested,
  COUNT(DISTINCT CASE WHEN s.status = 'applied' THEN j.id END) AS applied,
  COUNT(DISTINCT CASE WHEN s.status = 'skipped' THEN j.id END) AS skipped,
  COUNT(DISTINCT CASE WHEN s.rating = 1 THEN j.id END) AS goodMatch,
  COUNT(DISTINCT CASE WHEN s.rating = -1 THEN j.id END) AS poorMatch`;

function toMap(rows: Row[]): Record<string, OutcomeCounts> {
  return Object.fromEntries(rows.map(({ key, ...counts }) => [key, counts]));
}

/** Outcomes per board (the job's source). Only jobs some target kept are counted. */
export function outcomesBySource(): Record<string, OutcomeCounts> {
  return toMap(
    getDb()
      .prepare(
        `SELECT j.source AS key, ${OUTCOMES}
         FROM jobs j
         JOIN job_targets jt ON jt.job_id = j.id
         LEFT JOIN job_status s ON s.job_id = j.id
         WHERE j.duplicate_of IS NULL
         GROUP BY j.source`,
      )
      .all() as Row[],
  );
}

/** Outcomes per target. A job kept by two targets counts for both. */
export function outcomesByTarget(): Record<string, OutcomeCounts> {
  return toMap(
    getDb()
      .prepare(
        `SELECT jt.target_id AS key, ${OUTCOMES}
         FROM jobs j
         JOIN job_targets jt ON jt.job_id = j.id
         LEFT JOIN job_status s ON s.job_id = j.id
         WHERE j.duplicate_of IS NULL
         GROUP BY jt.target_id`,
      )
      .all() as Row[],
  );
}
