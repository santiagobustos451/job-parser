import type { BrowserSession } from '../browser/session.ts';
import type { SearchSettings } from '../types/settings.ts';
import { createComputrabajoSource } from './sources/computrabajo.ts';
import { createJobspySources } from './sources/jobspy-source.ts';
import type { Job } from './types.ts';

/** The target's query lists. `base` is language-agnostic (usually English), `es` is Spanish. */
export type QuerySets = { base: string[]; es: string[] };
export type QueryLanguage = keyof QuerySets;

/** Queries for one source: its languages in preference order, without repeats. */
export function queriesFor(
  sets: QuerySets,
  languages: QueryLanguage[],
): string[] {
  const seen = new Set<string>();
  const queries: string[] = [];
  for (const language of languages) {
    for (const query of sets[language]) {
      const key = query.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        queries.push(query);
      }
    }
  }
  return queries;
}

export type FetchRequest = {
  queries: string[];
  locations: string[];
};

export type FetchResult = {
  jobs: Job[];
  /** One entry per failed query/location scrape; the others still ran. */
  errors: string[];
};

export type SourceAvailability = { ok: true } | { ok: false; reason: string };

export type SourceContext = {
  settings: SearchSettings;
  /** Shared visible browser. Launched lazily, so sources that never call getPage() never open a window. */
  browser: BrowserSession;
  /**
   * The stored job for (source, sourceId), or null. Lets a source skip
   * expensive detail requests for jobs we already have: insertJob never
   * refreshes existing rows, so returning the stored job is equivalent.
   */
  knownJob(source: string, sourceId: string): Job | null;
};

export type JobSource = {
  /** Stored in jobs.source and settings.search.platforms. */
  id: string;
  label: string;
  /** True when the source drives the shared visible browser window. */
  needsBrowser: boolean;
  /** Which of the target's query lists this board gets, most preferred first. */
  queryLanguages: QueryLanguage[];
  /** Cheap check for the UI and for run start. */
  availability(): Promise<SourceAvailability>;
  fetch(request: FetchRequest, ctx: SourceContext): Promise<FetchResult>;
};

const sources: JobSource[] = [
  ...createJobspySources(),
  createComputrabajoSource(),
];

export function listSources(): readonly JobSource[] {
  return sources;
}

export function getSource(id: string): JobSource | null {
  return sources.find((s) => s.id === id) ?? null;
}

/**
 * Runs every selected platform in order and merges the results. A source that
 * is unknown, unavailable, or throws adds an error and the others still run.
 */
export async function fetchFromSources(
  platformIds: string[],
  request: { queries: QuerySets; locations: string[] },
  ctx: SourceContext,
): Promise<FetchResult> {
  const jobs: Job[] = [];
  const errors: string[] = [];

  for (const id of platformIds) {
    const source = getSource(id);
    if (!source) {
      errors.push(`${id}: unknown platform`);
      continue;
    }
    try {
      const availability = await source.availability();
      if (!availability.ok) {
        errors.push(`${id}: ${availability.reason}`);
        continue;
      }
      const result = await source.fetch(
        {
          queries: queriesFor(request.queries, source.queryLanguages),
          locations: request.locations,
        },
        ctx,
      );
      jobs.push(...result.jobs);
      errors.push(...result.errors.map((e) => `${id}: ${e}`));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`${id}: ${message}`);
    }
  }

  return { jobs, errors };
}
