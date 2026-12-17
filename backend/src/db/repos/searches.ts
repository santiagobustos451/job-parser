import { getDb } from '../client.ts';
import type { SourceReport } from '../../jobs/source.ts';

export type SearchState = 'running' | 'done' | 'failed';

export type TargetProgress = {
  state: 'pending' | 'running' | 'done' | 'failed';
  fetched: number;
  rejectedLocation: number;
  rejectedTitle: number;
  kept: number;
  inserted: number;
  existing: number;
  scored: number;
  llmScored: number;
  llmFailed: number;
  /** Jobs given to the model in this run. Absent until rating starts, and with no model. */
  llmQueued?: number;
  errors: string[];
};

export type SearchProgress = {
  scrape: boolean;
  llm: 'ok' | 'not_configured';
  /** Jobs the boards returned for the whole run, before any target's filters. */
  fetched: number;
  /**
   * One entry per board searched: what it returned and whether it was blocked.
   * While the boards are searched it holds the ones that have answered so far.
   */
  sources: SourceReport[];
  /**
   * The boards of this run: how many have answered, out of how many, and
   * which they are (`browser`: read in the shared window, one at a time, in
   * this order).
   */
  boards?: {
    total: number;
    done: number;
    list?: { id: string; label: string; browser: boolean }[];
  };
  /** Problems reported by the boards (not tied to one target). */
  errors: string[];
  targets: Record<string, TargetProgress>;
};

export type SearchRun = {
  id: number;
  startedAt: string;
  finishedAt: string | null;
  state: SearchState;
  progress: SearchProgress | Record<string, never>;
  error: string | null;
};

type SearchRow = {
  id: number;
  started_at: string;
  finished_at: string | null;
  state: SearchState;
  progress: string;
  error: string | null;
};

function toRun(row: SearchRow): SearchRun {
  return {
    id: row.id,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    state: row.state,
    progress: JSON.parse(row.progress) as SearchRun['progress'],
    error: row.error,
  };
}

export function hasRunningSearch(): boolean {
  return (
    getDb()
      .prepare("SELECT 1 AS x FROM searches WHERE state = 'running' LIMIT 1")
      .get() !== undefined
  );
}

export function createSearchRun(progress: SearchProgress): number {
  const row = getDb()
    .prepare('INSERT INTO searches (progress) VALUES (?) RETURNING id')
    .get(JSON.stringify(progress)) as { id: number };
  return row.id;
}

export function saveSearchProgress(id: number, progress: SearchProgress): void {
  getDb()
    .prepare('UPDATE searches SET progress = ? WHERE id = ?')
    .run(JSON.stringify(progress), id);
}

export function finishSearchRun(
  id: number,
  state: 'done' | 'failed',
  error: string | null,
): void {
  getDb()
    .prepare(
      "UPDATE searches SET state = ?, error = ?, finished_at = datetime('now') WHERE id = ?",
    )
    .run(state, error, id);
}

/** Runs left in `running` by a previous process can never finish. */
export function failStaleSearches(): void {
  getDb()
    .prepare(
      "UPDATE searches SET state = 'failed', error = 'Interrupted by restart', finished_at = datetime('now') WHERE state = 'running'",
    )
    .run();
}

export function getSearchRun(id: number): SearchRun | null {
  const row = getDb().prepare('SELECT * FROM searches WHERE id = ?').get(id) as
    SearchRow | undefined;
  return row ? toRun(row) : null;
}

export function listSearchRuns(limit: number): SearchRun[] {
  const rows = getDb()
    .prepare('SELECT * FROM searches ORDER BY id DESC LIMIT ?')
    .all(limit) as SearchRow[];
  return rows.map(toRun);
}
