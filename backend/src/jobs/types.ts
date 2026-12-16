import type { ApplyInfo } from '../domain/apply.ts';

export type Job = {
  source: string;
  sourceId: string | null;

  title: string;
  company: string | null;
  location: string | null;

  url: string;
  directUrl: string | null;

  datePosted: string | null;

  description: string;

  isRemote: boolean | null;

  salary: {
    min: number | null;
    max: number | null;
    currency: string | null;
    interval: string | null;
  };

  /** The search word and place that found it, for per-word stats. Absent for feeds. */
  foundBy?: FoundBy;

  /** LinkedIn only: true = apply on the board, false = on the employer's site. Absent when not stated. */
  applyOnBoard?: boolean;
};

export type FoundBy = { query: string; location: string };

/** Tags the jobs added to `jobs` since index `from` with the search that found them. */
export function tagFound(
  jobs: Job[],
  from: number,
  query: string,
  location: string,
): void {
  for (let i = from; i < jobs.length; i++) {
    jobs[i]!.foundBy ??= { query, location };
  }
}

export type StoredJob = Job & {
  id: number;
  createdAt: string;
  apply: ApplyInfo;
};
