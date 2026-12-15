import { scrapeJobs, WORKING_SITES } from 'ts-jobspy';
import type { Job as JobspyJob, SiteName } from 'ts-jobspy';
import type { FetchRequest, FetchResult } from './source.ts';
import type { Job } from './types.ts';

export const supportedSites: readonly string[] = WORKING_SITES;

export type JobSpyConfig = {
  sites: string[];
  resultsWanted: number;
  hoursOld: number;
  country: string;
};

export async function fetchJobs(
  request: FetchRequest,
  config: JobSpyConfig,
): Promise<FetchResult> {
  const jobs: Job[] = [];
  const errors: string[] = [];

  for (const query of request.queries) {
    for (const location of request.locations) {
      try {
        const result = await scrapeJobs({
          sites: config.sites as SiteName[],
          searchTerm: query,
          location,
          resultsWanted: config.resultsWanted,
          hoursOld: config.hoursOld,
          country: config.country,
          dedupe: 'content',
        });
        jobs.push(...result.jobs.map(mapJob));
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        errors.push(`"${query}" in "${location}": ${message}`);
      }
    }
  }

  return { jobs, errors };
}

function mapJob(job: JobspyJob): Job {
  return {
    source: job.site,
    sourceId: job.id ?? job.jobUrl,
    title: job.title,
    company: job.company,
    location: job.location,
    url: job.jobUrl,
    directUrl: job.jobUrlDirect,
    datePosted: job.datePosted,
    description: job.description ?? '',
    isRemote: job.isRemote ?? null,
    salary: {
      min: job.minAmount ?? null,
      max: job.maxAmount ?? null,
      currency: job.currency ?? null,
      interval: job.interval ?? null,
    },
  };
}
