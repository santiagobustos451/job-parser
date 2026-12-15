import { scrapeJobs, WORKING_SITES } from 'ts-jobspy';
import type { Job as JobspyJob, SiteName } from 'ts-jobspy';
import { remoteFromText } from './remote.ts';
import type { FetchRequest, FetchResult } from './source.ts';
import type { Job } from './types.ts';

export const supportedSites: readonly string[] = WORKING_SITES;

export type JobSpyConfig = {
  sites: string[];
  resultsWanted: number;
  hoursOld: number;
  country: string;
};

type Scrape = typeof scrapeJobs;

function capitalize(value: string): string {
  return value.replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
}

/**
 * What to send a board for one query and location. Indeed has no usable remote
 * filter for most countries (its flag returns nothing), so a "Remote" search
 * becomes a country-wide search for the query plus the word "remoto".
 */
export function searchFor(
  sites: string[],
  query: string,
  location: string,
  country: string,
): { searchTerm: string; location: string } {
  if (location === 'Remote' && sites.length === 1 && sites[0] === 'indeed') {
    return { searchTerm: `${query} remoto`, location: capitalize(country) };
  }
  return { searchTerm: query, location };
}

/** "Córdoba, X, AR" -> "Córdoba, X, Argentina", so location rules can match the country by name. */
export function expandCountry(
  location: string | null,
  country: string,
): string | null {
  if (!location) return location;
  return location.replace(/,\s*[A-Z]{2}$/, `, ${capitalize(country)}`);
}

export async function fetchJobs(
  request: FetchRequest,
  config: JobSpyConfig,
  scrape: Scrape = scrapeJobs,
): Promise<FetchResult> {
  const jobs: Job[] = [];
  const errors: string[] = [];
  let requests = 0;
  let blocked: string | undefined;

  for (const query of request.queries) {
    for (const location of request.locations) {
      const label = `"${query}" in "${location}"`;
      try {
        requests++;
        const result = await scrape({
          sites: config.sites as SiteName[],
          ...searchFor(config.sites, query, location, config.country),
          resultsWanted: config.resultsWanted,
          hoursOld: config.hoursOld,
          country: config.country,
          dedupe: 'content',
        });
        jobs.push(
          ...result.jobs.map((job) => ({
            ...mapJob(job, config.country),
            foundBy: { query, location },
          })),
        );
        // The library logs a failed board and returns no jobs: surface it.
        for (const site of result.meta?.sites ?? []) {
          if (site.error) {
            errors.push(`${label}: ${site.error.message}`);
            if (
              /\b(429|403)\b|blocked|too many requests/i.test(
                site.error.message,
              )
            ) {
              blocked = site.error.message;
            }
          }
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        errors.push(`${label}: ${message}`);
      }
      if (blocked) {
        // No point sending more searches to a board that is refusing them.
        return { jobs, errors, requests, blocked };
      }
    }
  }

  return { jobs, errors, requests };
}

function mapJob(job: JobspyJob, country: string): Job {
  const description = job.description ?? '';
  return {
    source: job.site,
    sourceId: job.id ?? job.jobUrl,
    title: job.title,
    company: job.company,
    location: expandCountry(job.location, country),
    url: job.jobUrl,
    directUrl: job.jobUrlDirect,
    datePosted: job.datePosted,
    description,
    isRemote: job.isRemote ? true : remoteFromText(job.title, description),
    salary: {
      min: job.minAmount ?? null,
      max: job.maxAmount ?? null,
      currency: job.currency ?? null,
      interval: job.interval ?? null,
    },
  };
}
