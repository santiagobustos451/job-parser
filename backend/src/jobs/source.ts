import type { BrowserSession } from '../browser/session.ts';
import { findCountry } from '../domain/countries.ts';
import { movePlaces } from '../domain/filters/regions.ts';
import type { SearchSettings } from '../types/settings.ts';
import { createBumeranSource } from './sources/bumeran.ts';
import { createLinkedinAccountSource } from './sources/linkedin-account.ts';
import { createCompanyBoardsSource } from './sources/company-boards.ts';
import { createComputrabajoSource } from './sources/computrabajo.ts';
import { createGetonbrdSource } from './sources/getonbrd.ts';
import { createHimalayasSource } from './sources/himalayas.ts';
import { createJobspySources } from './sources/jobspy-source.ts';
import { createLinkedinSource } from './sources/linkedin.ts';
import { createRemoteOkSource } from './sources/remoteok.ts';
import { createRemotiveSource } from './sources/remotive.ts';
import { createWeWorkRemotelySource } from './sources/weworkremotely.ts';
import type { Job } from './types.ts';

/** The target's query lists. `base` is language-agnostic (usually English), `es` is Spanish. */
export type QuerySets = { base: string[]; es: string[] };
export type QueryLanguage = keyof QuerySets;

/**
 * Queries for one source: its languages taken in turns (first of each, then
 * second of each...), without repeats, so a cap on the list keeps every language.
 */
export function queriesFor(
  sets: QuerySets,
  languages: QueryLanguage[],
): string[] {
  const seen = new Set<string>();
  const queries: string[] = [];
  const longest = Math.max(0, ...languages.map((l) => sets[l].length));
  for (let i = 0; i < longest; i++) {
    for (const language of languages) {
      const query = sets[language][i];
      if (query === undefined) continue;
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
  /** Regions the remote searches should cover besides the country ("Latin America"). */
  remoteRegions?: string[];
  /** Places abroad to look for office jobs in, each with its own words. Searched last. */
  abroad?: { place: string; queries: string[] }[];
};

export type SearchRequest = {
  queries: QuerySets;
  locations: string[];
  remoteRegions?: string[];
  /** Regions the user would move to for an office job. */
  moveRegions?: string[];
};

export type FetchResult = {
  jobs: Job[];
  /** One entry per failed query/location scrape; the others still ran. */
  errors: string[];
  /** Requests sent to the board, when the source counts them. */
  requests?: number;
  /** Set when the board refused us (rate limit, sign-in wall): why. */
  blocked?: string;
};

export type SourceStatus =
  'ok' | 'empty' | 'blocked' | 'failed' | 'unavailable';

/** What one board did in one fetch, for the run report. */
export type SourceReport = {
  id: string;
  label: string;
  status: SourceStatus;
  jobs: number;
  requests: number | null;
  errors: number;
  ms: number;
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
  /**
   * False when the run will reject a job with this title. Lets a source skip
   * the detail request for it. Absent = every title is wanted.
   */
  acceptTitle?(title: string): boolean;
};

export type JobSource = {
  /** Stored in jobs.source and settings.search.platforms. */
  id: string;
  label: string;
  /** True when the source drives the shared visible browser window. */
  needsBrowser: boolean;
  /**
   * The languages this board's postings are written in, most common first. It
   * only gets the targets' search words in these: ['es'] for Spanish-only
   * boards, ['base'] (English) for international ones, both for mixed ones.
   */
  queryLanguages: QueryLanguage[];
  /** ISO codes of the only countries it has jobs in. Absent = any country. */
  countries?: readonly string[];
  /** Cheap check for the UI and for run start. */
  availability(): Promise<SourceAvailability>;
  fetch(request: FetchRequest, ctx: SourceContext): Promise<FetchResult>;
};

const sources: JobSource[] = [
  createLinkedinSource(),
  createLinkedinAccountSource(),
  ...createJobspySources(),
  createComputrabajoSource(),
  createBumeranSource(),
  createGetonbrdSource(),
  createHimalayasSource(),
  createRemotiveSource(),
  createRemoteOkSource(),
  createWeWorkRemotelySource(),
  createCompanyBoardsSource(),
];

export function listSources(): readonly JobSource[] {
  return sources;
}

export function getSource(id: string): JobSource | null {
  return sources.find((s) => s.id === id) ?? null;
}

/** False when the board has no site for the country the user lives in. */
export function coversCountry(source: JobSource, country: string): boolean {
  const code = findCountry(country)?.code;
  return !source.countries || (!!code && source.countries.includes(code));
}

async function runSource(
  id: string,
  request: SearchRequest,
  ctx: SourceContext,
): Promise<{ result: FetchResult; report: SourceReport }> {
  const started = Date.now();
  const source = getSource(id);
  console.log(`${source?.label ?? id}: searching`);
  const done = (
    result: FetchResult,
    status?: SourceStatus,
  ): { result: FetchResult; report: SourceReport } => ({
    result,
    report: {
      id,
      label: source?.label ?? id,
      status:
        status ??
        (result.blocked
          ? 'blocked'
          : result.jobs.length > 0
            ? 'ok'
            : result.errors.length > 0
              ? 'failed'
              : 'empty'),
      jobs: result.jobs.length,
      requests: result.requests ?? null,
      errors: result.errors.length,
      ms: Date.now() - started,
    },
  });

  if (!source) {
    return done({ jobs: [], errors: ['unknown platform'] }, 'unavailable');
  }
  if (!coversCountry(source, ctx.settings.country)) {
    return done(
      { jobs: [], errors: [`has no jobs in ${ctx.settings.country}`] },
      'unavailable',
    );
  }
  try {
    const availability = await source.availability();
    if (!availability.ok) {
      return done({ jobs: [], errors: [availability.reason] }, 'unavailable');
    }
    const queries = queriesFor(request.queries, source.queryLanguages).slice(
      0,
      ctx.settings.maxQueries,
    );
    if (queries.length === 0 && !source.queryLanguages.includes('base')) {
      return done(
        {
          jobs: [],
          errors: ['no Spanish search words in the enabled targets'],
        },
        'failed',
      );
    }
    return done(
      await source.fetch(
        {
          queries,
          locations: request.locations,
          remoteRegions: request.remoteRegions,
          abroad: movePlaces(request.moveRegions ?? []).map(
            ({ place, spanish }) => ({
              place,
              queries: queriesFor(
                request.queries,
                source.queryLanguages.filter((l) => spanish || l !== 'es'),
              ).slice(0, ctx.settings.maxQueries),
            }),
          ),
        },
        ctx,
      ),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return done({ jobs: [], errors: [message] }, 'failed');
  }
}

/**
 * Runs every selected platform and merges the results in the given order.
 * Boards run at the same time, except those that drive the shared browser
 * window, which take turns. A source that is unknown, unavailable, or throws
 * adds an error and the others still run.
 */
/** One line per board when it finishes, with its first problem if it had any. */
function logReport(report: SourceReport, errors: string[]): void {
  const seconds = Math.round(report.ms / 1000);
  const line = `${report.label}: ${report.jobs} jobs in ${seconds}s`;
  if (errors.length === 0) console.log(line);
  else console.warn(`${line}, ${errors.length} problems: ${errors[0]}`);
}

export async function fetchFromSources(
  platformIds: string[],
  request: SearchRequest,
  ctx: SourceContext,
  /** Called as each board finishes, in the order they finish. */
  onDone: (report: SourceReport) => void = () => {},
): Promise<FetchResult & { sources: SourceReport[] }> {
  let browserQueue: Promise<unknown> = Promise.resolve();
  const runs = platformIds.map((id) => {
    if (!getSource(id)?.needsBrowser) {
      return runSource(id, request, ctx);
    }
    const run = browserQueue.then(() => runSource(id, request, ctx));
    browserQueue = run;
    return run;
  });

  const jobs: Job[] = [];
  const errors: string[] = [];
  const reports: SourceReport[] = [];
  const logged = runs.map(async (run) => {
    const done = await run;
    logReport(done.report, done.result.errors);
    onDone(done.report);
    return done;
  });
  for (const { result, report } of await Promise.all(logged)) {
    jobs.push(...result.jobs);
    errors.push(...result.errors.map((e) => `${report.id}: ${e}`));
    reports.push(report);
  }
  return { jobs, errors, sources: reports };
}
