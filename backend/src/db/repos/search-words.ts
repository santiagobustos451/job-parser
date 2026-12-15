// Per-word stats: which search word (and place) found which jobs, and how well each word does.
import { getDb, transaction } from '../client.ts';

export type WordCount = {
  source: string;
  /** '' for feeds that take no search word. */
  query: string;
  location: string;
  /** Jobs the board returned for this word (after the board's own title check). */
  fetched: number;
  /** Jobs some target kept. */
  kept: number;
  /** Kept jobs that were not saved before. */
  new: number;
};

/** Saves one run's counts per board, word and place. */
export function recordSearchWords(searchId: number, counts: WordCount[]): void {
  const insert = getDb().prepare(
    `INSERT OR REPLACE INTO search_words (search_id, source, query, location, fetched, kept, new)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  transaction(() => {
    for (const c of counts) {
      insert.run(
        searchId,
        c.source,
        c.query,
        c.location,
        c.fetched,
        c.kept,
        c.new,
      );
    }
  });
}

/** Notes that a word found a saved job (first time only). */
export function linkJobWord(
  jobId: number,
  source: string,
  query: string,
  location: string,
  searchId: number,
): void {
  getDb()
    .prepare(
      `INSERT OR IGNORE INTO job_words (job_id, source, query, location, first_search_id)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(jobId, source, query, location, searchId);
}

export type WordStats = {
  source: string;
  query: string;
  /** Runs that searched this word on this board. */
  runs: number;
  fetched: number;
  kept: number;
  new: number;
  /** Saved jobs this word found (any run), and what the user did with them. */
  saved: number;
  interested: number;
  applied: number;
  skipped: number;
  goodMatch: number;
  poorMatch: number;
  /** Average best score over its saved jobs, or null. */
  avgScore: number | null;
};

/** One row per board and word, places summed. */
export function wordStats(): WordStats[] {
  const db = getDb();
  const counts = db
    .prepare(
      `SELECT source, query, COUNT(DISTINCT search_id) AS runs,
         SUM(fetched) AS fetched, SUM(kept) AS kept, SUM(new) AS new
       FROM search_words GROUP BY source, query`,
    )
    .all() as {
    source: string;
    query: string;
    runs: number;
    fetched: number;
    kept: number;
    new: number;
  }[];
  const outcomes = db
    .prepare(
      `SELECT w.source, w.query,
         COUNT(DISTINCT j.id) AS saved,
         COUNT(DISTINCT CASE WHEN s.status = 'interested' THEN j.id END) AS interested,
         COUNT(DISTINCT CASE WHEN s.status = 'applied' THEN j.id END) AS applied,
         COUNT(DISTINCT CASE WHEN s.status = 'skipped' THEN j.id END) AS skipped,
         COUNT(DISTINCT CASE WHEN s.rating = 1 THEN j.id END) AS goodMatch,
         COUNT(DISTINCT CASE WHEN s.rating = -1 THEN j.id END) AS poorMatch,
         AVG(best.score) AS avgScore
       FROM job_words w
       JOIN jobs j ON j.id = w.job_id AND j.duplicate_of IS NULL
       LEFT JOIN job_status s ON s.job_id = j.id
       LEFT JOIN (SELECT job_id, MAX(rank) AS score FROM job_targets GROUP BY job_id) best
         ON best.job_id = j.id
       GROUP BY w.source, w.query`,
    )
    .all() as (Omit<WordStats, 'runs' | 'fetched' | 'kept' | 'new'> & {
    source: string;
    query: string;
  })[];

  const key = (r: { source: string; query: string }) =>
    `${r.source}\u0000${r.query}`;
  const byKey = new Map<string, WordStats>();
  for (const c of counts) {
    byKey.set(key(c), {
      ...c,
      saved: 0,
      interested: 0,
      applied: 0,
      skipped: 0,
      goodMatch: 0,
      poorMatch: 0,
      avgScore: null,
    });
  }
  for (const o of outcomes) {
    const row = byKey.get(key(o)) ?? {
      source: o.source,
      query: o.query,
      runs: 0,
      fetched: 0,
      kept: 0,
      new: 0,
      saved: 0,
      interested: 0,
      applied: 0,
      skipped: 0,
      goodMatch: 0,
      poorMatch: 0,
      avgScore: null,
    };
    byKey.set(key(o), {
      ...row,
      saved: o.saved,
      interested: o.interested,
      applied: o.applied,
      skipped: o.skipped,
      goodMatch: o.goodMatch,
      poorMatch: o.poorMatch,
      avgScore: o.avgScore === null ? null : Math.round(o.avgScore),
    });
  }
  return [...byKey.values()].sort((a, b) => b.kept - a.kept);
}
