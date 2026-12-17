import { browserSession, releaseBrowser } from '../browser/session.ts';
import { ApiError } from '../api/errors.ts';
import { getProfile } from '../db/repos/profile.ts';
import {
  createSearchRun,
  finishSearchRun,
  hasRunningSearch,
  saveSearchProgress,
} from '../db/repos/searches.ts';
import type { SearchProgress, TargetProgress } from '../db/repos/searches.ts';
import { getSettings } from '../db/repos/settings.ts';
import { getTarget, listTargets } from '../db/repos/targets.ts';
import {
  archiveOldJobs,
  backfillDuplicates,
  getJobBySource,
  insertJob,
  linkJobTarget,
  markFound,
} from '../db/repos/jobs.ts';
import { filterJobs } from '../domain/filters/index.ts';
import { wantsTitle } from '../domain/filters/title.ts';
import { uniqueStrings } from '../domain/text.ts';
import {
  archiveWeakMoves,
  scoreTarget,
} from '../domain/scoring/score-target.ts';
import { searchLocations } from '../domain/targets.ts';
import { fetchFromSources, getSource } from '../jobs/source.ts';
import {
  linkJobWord,
  recordSearchWords,
  type WordCount,
} from '../db/repos/search-words.ts';
import type { SearchRequest } from '../jobs/source.ts';
import type { Job } from '../jobs/types.ts';
import { tryGetLLM } from '../llm/slots.ts';
import type { Target } from '../types/target.ts';

export type SearchOptions = {
  /** Defaults to every enabled target. */
  targetIds?: string[];
  /** False re-scores jobs already in the database without scraping. */
  scrape: boolean;
  /** Rate the top jobs again with the current everyday model, even if already rated. */
  rerate?: boolean;
};

export type PreparedSearch = {
  id: number;
  targets: Target[];
  options: SearchOptions;
};

/** Takes items from each list in turns, so a cap on the result keeps something from every list. */
function inTurns(lists: string[][]): string[] {
  const out: string[] = [];
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++) {
    for (const list of lists) {
      if (list[i] !== undefined) out.push(list[i] as string);
    }
  }
  return uniqueStrings(out);
}

/**
 * One request for the whole run: the targets' search words, places and remote
 * regions merged, so each board is asked each thing once however many targets
 * want it.
 */
export function sweepRequest(targets: Target[]): SearchRequest {
  return {
    queries: {
      base: inTurns(targets.map((t) => t.queries)),
      es: inTurns(targets.map((t) => t.queriesEs)),
    },
    locations: uniqueStrings(targets.flatMap(searchLocations)),
    remoteRegions: uniqueStrings(
      targets
        .filter((t) => t.remotePolicy !== 'onsite_only')
        .flatMap((t) => t.remoteRegions),
    ),
    moveRegions: uniqueStrings(
      targets
        .filter((t) => t.remotePolicy !== 'remote_only')
        .flatMap((t) => t.remoteRegions),
    ),
  };
}

function emptyProgress(): TargetProgress {
  return {
    state: 'pending',
    fetched: 0,
    rejectedLocation: 0,
    rejectedTitle: 0,
    kept: 0,
    inserted: 0,
    existing: 0,
    scored: 0,
    llmScored: 0,
    llmFailed: 0,
    errors: [],
  };
}

/** Validates the request and records a new run. Throws ApiError if it cannot start. */
export function prepareSearch(options: SearchOptions): PreparedSearch {
  if (hasRunningSearch()) {
    throw new ApiError(409, 'search_running', 'A search is already running');
  }
  if (!getProfile()) {
    throw new ApiError(
      409,
      'profile_missing',
      'Upload your master CV before searching',
    );
  }

  let targets: Target[];
  if (options.targetIds) {
    targets = options.targetIds.map((id) => {
      const target = getTarget(id);
      if (!target) {
        throw new ApiError(404, 'target_not_found', `Target "${id}" not found`);
      }
      return target;
    });
  } else {
    targets = listTargets().filter((t) => t.enabled);
  }
  if (targets.length === 0) {
    throw new ApiError(
      400,
      'no_targets',
      'No targets to search. Create or enable a target first',
    );
  }

  const progress: SearchProgress = {
    scrape: options.scrape,
    llm: tryGetLLM('cheap') ? 'ok' : 'not_configured',
    fetched: 0,
    sources: [],
    errors: [],
    targets: Object.fromEntries(targets.map((t) => [t.id, emptyProgress()])),
  };

  return { id: createSearchRun(progress), targets, options };
}

/** Runs a prepared search to completion. Never throws; failures are recorded on the run. */
export async function executeSearch(prepared: PreparedSearch): Promise<void> {
  const { id, targets, options } = prepared;
  const profile = getProfile();
  const progress: SearchProgress = {
    scrape: options.scrape,
    llm: tryGetLLM('cheap') ? 'ok' : 'not_configured',
    fetched: 0,
    sources: [],
    errors: [],
    targets: Object.fromEntries(targets.map((t) => [t.id, emptyProgress()])),
  };
  const save = () => saveSearchProgress(id, progress);
  console.log(
    `Search started: ${targets.map((t) => t.name).join(', ')}${options.scrape ? '' : ' (saved jobs only)'}`,
  );

  try {
    if (!profile) {
      throw new Error('Master CV missing');
    }
    const settings = getSettings();
    const llm = tryGetLLM('cheap');
    backfillDuplicates();

    // The boards are searched once for the whole run; each target then takes
    // the jobs that fit it.
    let swept: Job[] = [];
    // Per board, word and place: jobs returned, kept by some target, and new.
    const words = new Map<string, WordCount & { keptIds: Set<number> }>();
    const wordOf = (job: Job) => {
      const query = job.foundBy?.query ?? '';
      const location = job.foundBy?.location ?? '';
      const key = `${job.source}\u0000${query}\u0000${location}`;
      let entry = words.get(key);
      if (!entry) {
        entry = {
          source: job.source,
          query,
          location,
          fetched: 0,
          kept: 0,
          new: 0,
          keptIds: new Set(),
        };
        words.set(key, entry);
      }
      return entry;
    };
    if (options.scrape) {
      const boards = {
        total: settings.search.platforms.length,
        done: 0,
        list: settings.search.platforms.map((platform) => {
          const source = getSource(platform);
          return {
            id: platform,
            label: source?.label ?? platform,
            browser: source?.needsBrowser ?? false,
          };
        }),
      };
      progress.boards = boards;
      save();
      const fetched = await fetchFromSources(
        settings.search.platforms,
        sweepRequest(targets),
        {
          settings: settings.search,
          browser: browserSession,
          knownJob: getJobBySource,
          acceptTitle: (title) =>
            targets.some((target) => wantsTitle(title, target)),
        },
        (report) => {
          boards.done++;
          progress.sources.push(report);
          save();
        },
      );
      swept = fetched.jobs;
      for (const job of swept) wordOf(job).fetched++;
      progress.fetched = fetched.jobs.length;
      progress.sources = fetched.sources;
      progress.errors = fetched.errors;
      save();
    }

    archiveOldJobs();

    for (const target of targets) {
      const tp = progress.targets[target.id] as TargetProgress;
      tp.state = 'running';
      save();

      try {
        if (options.scrape) {
          tp.fetched = swept.length;

          const filtered = filterJobs(swept, target);
          tp.rejectedLocation = filtered.rejectedByLocation.length;
          tp.rejectedTitle = filtered.rejectedByTitle.length;
          tp.kept = filtered.kept.length;

          for (const job of filtered.kept) {
            const stored = insertJob(job);
            // A repeat of a saved job counts as that job.
            const jobId = stored.duplicateOf ?? stored.jobId;
            linkJobTarget(jobId, target.id);
            markFound(jobId, job.datePosted);
            const word = wordOf(job);
            if (!word.keptIds.has(jobId)) {
              word.keptIds.add(jobId);
              word.kept++;
              if (stored.isNew && stored.duplicateOf === undefined) word.new++;
              linkJobWord(jobId, job.source, word.query, word.location, id);
            }
            if (stored.isNew && stored.duplicateOf === undefined) {
              tp.inserted++;
            } else {
              tp.existing++;
            }
          }
          save();
        }

        const scored = await scoreTarget(target, profile, {
          llm,
          llmTopN: settings.search.llmTopN,
          force: options.rerate === true,
          onRating: (queued, soFar) => {
            tp.llmQueued = queued;
            tp.llmScored = soFar.llmScored;
            tp.llmFailed = soFar.llmFailed;
            save();
          },
        });
        tp.scored = scored.scored;
        tp.llmScored = scored.llmScored;
        tp.llmFailed = scored.llmFailed;
        tp.errors.push(...scored.errors);
        tp.state = 'done';
        console.log(
          `${target.name}: ${tp.inserted} new jobs, ${tp.llmScored} rated by the model${tp.llmFailed ? `, ${tp.llmFailed} could not be rated` : ''}`,
        );
      } catch (error) {
        tp.state = 'failed';
        const message = error instanceof Error ? error.message : String(error);
        tp.errors.push(message);
        console.error(`${target.name}: failed: ${message}`);
      }
      save();
    }

    // If the model failed, jobs it could not rate wait for the next run.
    const failed = Object.values(progress.targets).some((t) => t.llmFailed > 0);
    const weak = archiveWeakMoves(
      targets,
      !llm ? 'keywords' : failed ? 'keep' : 'drop',
    );
    if (weak > 0) {
      console.log(`${weak} jobs abroad were not good enough to move for`);
    }

    if (options.scrape) {
      recordSearchWords(
        id,
        [...words.values()].map(({ keptIds: _ids, ...count }) => count),
      );
    }
    finishSearchRun(id, 'done', null);
    console.log('Search finished');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    finishSearchRun(id, 'failed', message);
    console.error(`Search failed: ${message}`);
  } finally {
    await releaseBrowser().catch(() => {});
  }
}

/** Starts a search in the background and returns its id immediately. */
export function startSearch(options: SearchOptions): number {
  const prepared = prepareSearch(options);
  void executeSearch(prepared);
  return prepared.id;
}
