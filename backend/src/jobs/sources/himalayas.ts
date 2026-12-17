// Himalayas: remote jobs API, searched for jobs open to the run's country.
import { findCountry } from '../../domain/countries.ts';
import { awayCountries } from '../../domain/filters/regions.ts';
import type { JobSource } from '../source.ts';
import type { Job } from '../types.ts';
import { tagFound } from '../types.ts';
import {
  errorText,
  getJson,
  htmlToText,
  isFresh,
  isoDate,
  wantsTitle,
} from './feed-util.ts';
import type { FeedOptions } from './feed-util.ts';

export type HimalayasItem = {
  guid: string;
  title: string;
  companyName?: string;
  applicationLink?: string;
  description?: string;
  excerpt?: string;
  pubDate?: number;
  locationRestrictions?: string[];
  minSalary?: number | null;
  maxSalary?: number | null;
  currency?: string | null;
  salaryPeriod?: string | null;
};

function where(restrictions: string[], country: string): string {
  if (restrictions.length === 0) return 'Remote, anywhere';
  if (restrictions.length > 6) {
    return restrictions.includes(country)
      ? `Remote, open to ${country} and ${restrictions.length - 1} more countries`
      : `Remote, ${restrictions.length} countries`;
  }
  return `Remote (${restrictions.join(', ')})`;
}

export function himalayasToJob(item: HimalayasItem, country: string): Job {
  const pay = Boolean(item.minSalary || item.maxSalary);
  return {
    source: 'himalayas',
    sourceId: item.guid,
    title: item.title.trim(),
    company: item.companyName ?? null,
    location: where(item.locationRestrictions ?? [], country),
    url: item.guid,
    directUrl: item.applicationLink ?? null,
    datePosted: item.pubDate ? isoDate(item.pubDate * 1000) : null,
    description: htmlToText(item.description ?? item.excerpt ?? ''),
    isRemote: true,
    salary: {
      min: pay ? (item.minSalary ?? null) : null,
      max: pay ? (item.maxSalary ?? null) : null,
      currency: pay ? (item.currency ?? null) : null,
      interval: pay ? (item.salaryPeriod ?? null) : null,
    },
  };
}

export function createHimalayasSource(options: FeedOptions = {}): JobSource {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now;
  return {
    id: 'himalayas',
    label: 'Himalayas',
    needsBrowser: false,
    queryLanguages: ['base'],
    availability: async () => ({ ok: true }),
    async fetch(request, ctx) {
      const jobs: Job[] = [];
      const errors: string[] = [];
      const seen = new Set<string>();
      const country = ctx.settings.country;
      // The run's country first: a job open to both is described as open to it.
      const countries = [
        country,
        ...awayCountries(request.remoteRegions ?? []),
      ];
      let requests = 0;
      for (const query of request.queries) {
        const from = jobs.length;
        for (const place of countries) {
          const code = findCountry(place)?.code;
          try {
            requests++;
            const body = await getJson<{ jobs: HimalayasItem[] }>(
              `https://himalayas.app/jobs/api/search?q=${encodeURIComponent(query)}&sort=recent${code ? `&country=${code}` : ''}`,
              fetchImpl,
            );
            for (const item of body.jobs ?? []) {
              if (seen.has(item.guid)) continue;
              seen.add(item.guid);
              const job = himalayasToJob(item, place);
              if (
                isFresh(job.datePosted, ctx, now()) &&
                wantsTitle(job.title, ctx)
              )
                jobs.push(job);
            }
          } catch (error) {
            errors.push(
              `Himalayas "${query}" in ${place}: ${errorText(error)}`,
            );
          }
        }
        tagFound(jobs, from, query, 'Remote');
      }
      return { jobs, errors, requests };
    },
  };
}
