import type { Job } from '../../jobs/types.ts';
import type { Target } from '../../types/target.ts';
import { remoteEligibility } from './eligibility.ts';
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
    if (!passesTitleFilter(job, target)) {
      result.rejectedByTitle.push(job);
    } else if (
      !passesLocation(job, target) ||
      remoteEligibility(job, target.remoteRegions) === 'not_eligible'
    ) {
      result.rejectedByLocation.push(job);
    } else {
      result.kept.push(job);
    }
  }

  return result;
}
