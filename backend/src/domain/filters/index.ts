import type { Job } from '../../jobs/types.ts';
import type { Target } from '../../types/target.ts';
import { passesLocation } from './location.ts';
import { passesTitleFilter } from './title.ts';

export type FilterResult = {
  kept: Job[];
  rejectedByLocation: Job[];
  rejectedByTitle: Job[];
};

export function filterJobs(jobs: Job[], target: Target): FilterResult {
  const result: FilterResult = {
    kept: [],
    rejectedByLocation: [],
    rejectedByTitle: [],
  };

  for (const job of jobs) {
    if (!passesLocation(job, target)) {
      result.rejectedByLocation.push(job);
    } else if (!passesTitleFilter(job, target.excludedTitleKeywords)) {
      result.rejectedByTitle.push(job);
    } else {
      result.kept.push(job);
    }
  }

  return result;
}
