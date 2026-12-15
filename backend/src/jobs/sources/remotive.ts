// Remotive: public remote-jobs API with a search parameter.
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

export type RemotiveItem = {
  id: number;
  url: string;
  title: string;
  company_name?: string;
  publication_date?: string;
  candidate_required_location?: string;
  salary?: string;
  description?: string;
};

export function remotiveToJob(item: RemotiveItem): Job {
  const where = item.candidate_required_location?.trim();
  return {
    source: 'remotive',
    sourceId: String(item.id),
    title: item.title.trim(),
    company: item.company_name ?? null,
    location: where ? `Remote (${where})` : 'Remote',
    url: item.url,
    directUrl: null,
    // Remotive dates have no zone; they are UTC.
    datePosted: isoDate(
      item.publication_date ? `${item.publication_date}Z` : null,
    ),
    description: [
      item.salary ? `Salary: ${item.salary}` : '',
      htmlToText(item.description ?? ''),
    ]
      .filter(Boolean)
      .join('\n\n'),
    isRemote: true,
    salary: { min: null, max: null, currency: null, interval: null },
  };
}

export function createRemotiveSource(options: FeedOptions = {}): JobSource {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now;
  return {
    id: 'remotive',
    label: 'Remotive',
    needsBrowser: false,
    queryLanguages: ['base'],
    availability: async () => ({ ok: true }),
    async fetch(request, ctx) {
      const jobs: Job[] = [];
      const errors: string[] = [];
      const seen = new Set<number>();
      let requests = 0;
      for (const query of request.queries) {
        const from = jobs.length;
        try {
          requests++;
          const body = await getJson<{ jobs: RemotiveItem[] }>(
            `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(query)}&limit=100`,
            fetchImpl,
          );
          for (const item of body.jobs) {
            if (seen.has(item.id)) continue;
            seen.add(item.id);
            const job = remotiveToJob(item);
            if (
              isFresh(job.datePosted, ctx, now()) &&
              wantsTitle(job.title, ctx)
            )
              jobs.push(job);
          }
        } catch (error) {
          errors.push(`Remotive "${query}": ${errorText(error)}`);
        }
        tagFound(jobs, from, query, 'Remote');
      }
      return { jobs, errors, requests };
    },
  };
}
