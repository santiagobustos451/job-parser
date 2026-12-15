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
import { getJobBySource, insertJob, linkJobTarget } from '../db/repos/jobs.ts';
import { filterJobs } from '../domain/filters/index.ts';
import { containsTerm } from '../domain/text.ts';
import { scoreTarget } from '../domain/scoring/score-target.ts';
import { searchLocations } from '../domain/targets.ts';
import { fetchFromSources } from '../jobs/source.ts';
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
    sources: [],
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
    targets: Object.fromEntries(targets.map((t) => [t.id, emptyProgress()])),
  };
  const save = () => saveSearchProgress(id, progress);

  try {
    if (!profile) {
      throw new Error('Master CV missing');
    }
    const settings = getSettings();
    const llm = tryGetLLM('cheap');

    for (const target of targets) {
      const tp = progress.targets[target.id] as TargetProgress;
      tp.state = 'running';
      save();

      try {
        if (options.scrape) {
          const fetched = await fetchFromSources(
            settings.search.platforms,
            {
              queries: { base: target.queries, es: target.queriesEs },
              locations: searchLocations(target),
            },
            {
              settings: settings.search,
              browser: browserSession,
              knownJob: getJobBySource,
              acceptTitle: (title) =>
                !target.excludedTitleKeywords.some((keyword) =>
                  containsTerm(title, keyword),
                ),
            },
          );
          tp.errors.push(...fetched.errors);
          tp.sources = fetched.sources;
          tp.fetched = fetched.jobs.length;

          const filtered = filterJobs(fetched.jobs, target);
          tp.rejectedLocation = filtered.rejectedByLocation.length;
          tp.rejectedTitle = filtered.rejectedByTitle.length;
          tp.kept = filtered.kept.length;

          for (const job of filtered.kept) {
            const stored = insertJob(job);
            linkJobTarget(stored.jobId, target.id);
            if (stored.isNew) {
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
        });
        tp.scored = scored.scored;
        tp.llmScored = scored.llmScored;
        tp.llmFailed = scored.llmFailed;
        tp.errors.push(...scored.errors);
        tp.state = 'done';
      } catch (error) {
        tp.state = 'failed';
        tp.errors.push(error instanceof Error ? error.message : String(error));
      }
      save();
    }

    finishSearchRun(id, 'done', null);
  } catch (error) {
    finishSearchRun(
      id,
      'failed',
      error instanceof Error ? error.message : String(error),
    );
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
