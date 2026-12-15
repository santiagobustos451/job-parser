// RemoteOK: one JSON feed of the latest remote jobs, filtered locally.
import type { JobSource } from '../source.ts';
import type { Job } from '../types.ts';
import {
  errorText,
  getJson,
  htmlToText,
  isFresh,
  isoDate,
  wantsTitle,
} from './feed-util.ts';
import type { FeedOptions } from './feed-util.ts';

export type RemoteOkItem = {
  id?: string | number;
  date?: string;
  company?: string;
  position?: string;
  description?: string;
  location?: string;
  url?: string;
  apply_url?: string;
  salary_min?: number;
  salary_max?: number;
};

export function remoteOkToJob(item: RemoteOkItem): Job | null {
  if (!item.id || !item.position) return null;
  const pay = (item.salary_min ?? 0) > 0 || (item.salary_max ?? 0) > 0;
  return {
    source: 'remoteok',
    sourceId: String(item.id),
    title: item.position.trim(),
    company: item.company ?? null,
    location: item.location?.trim()
      ? `Remote (${item.location.trim()})`
      : 'Remote',
    url: item.url ?? `https://remoteok.com/remote-jobs/${item.id}`,
    directUrl: item.apply_url ?? null,
    datePosted: isoDate(item.date),
    description: htmlToText(item.description ?? ''),
    isRemote: true,
    salary: {
      min: pay ? item.salary_min || null : null,
      max: pay ? item.salary_max || null : null,
      currency: pay ? 'USD' : null,
      interval: pay ? 'yearly' : null,
    },
  };
}

export function createRemoteOkSource(options: FeedOptions = {}): JobSource {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now;
  return {
    id: 'remoteok',
    label: 'RemoteOK',
    needsBrowser: false,
    queryLanguages: ['base'],
    availability: async () => ({ ok: true }),
    async fetch(_request, ctx) {
      try {
        // The first entry is a legal notice, not a job.
        const items = await getJson<RemoteOkItem[]>(
          'https://remoteok.com/api',
          fetchImpl,
        );
        const jobs = items
          .map(remoteOkToJob)
          .filter((job): job is Job => job !== null)
          .filter(
            (job) =>
              isFresh(job.datePosted, ctx, now()) && wantsTitle(job.title, ctx),
          );
        return { jobs, errors: [], requests: 1 };
      } catch (error) {
        return {
          jobs: [],
          errors: [`RemoteOK: ${errorText(error)}`],
          requests: 1,
        };
      }
    },
  };
}
