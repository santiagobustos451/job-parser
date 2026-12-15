// Get on Board (getonbrd.com): public REST API, LatAm tech jobs, often with pay.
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

const API = 'https://www.getonbrd.com/api/v0/search/jobs';
const PER_PAGE = 50;

type Attributes = {
  title: string;
  description?: string | null;
  description_headline?: string | null;
  functions?: string | null;
  functions_headline?: string | null;
  desirable?: string | null;
  desirable_headline?: string | null;
  benefits?: string | null;
  benefits_headline?: string | null;
  projects?: string | null;
  remote?: boolean;
  /** fully_remote | remote_local | temporarily_remote | hybrid | no_remote */
  remote_modality?: string | null;
  remote_zone?: string | null;
  countries?: string[];
  min_salary?: number | null;
  max_salary?: number | null;
  published_at?: number | null;
  company?: { data?: { attributes?: { name?: string } } };
};

export type GobJob = {
  id: string;
  attributes: Attributes;
  links?: { public_url?: string };
};

function place(a: Attributes): { location: string; isRemote: boolean } {
  const countries = (a.countries ?? []).filter((c) => c !== 'Remote');
  switch (a.remote_modality) {
    case 'fully_remote':
      return {
        location: a.remote_zone
          ? `Remote (${a.remote_zone})`
          : 'Remote, anywhere',
        isRemote: true,
      };
    case 'remote_local':
    case 'temporarily_remote':
      return {
        location: `Remote, only from ${countries.join(', ') || 'the company’s country'}`,
        isRemote: true,
      };
    case 'hybrid':
      return { location: `Hybrid, ${countries.join(', ')}`, isRemote: false };
    default:
      return { location: countries.join(', ') || 'Unknown', isRemote: false };
  }
}

function section(
  headline: string | null | undefined,
  html: string | null | undefined,
): string {
  if (!html) return '';
  const text = htmlToText(html);
  return headline ? `${headline}\n${text}` : text;
}

export function gobToJob(item: GobJob): Job {
  const a = item.attributes;
  const { location, isRemote } = place(a);
  const salary = a.min_salary || a.max_salary;
  return {
    source: 'getonbrd',
    sourceId: item.id,
    title: a.title.trim(),
    company: a.company?.data?.attributes?.name ?? null,
    location,
    url: item.links?.public_url ?? `https://www.getonbrd.com/jobs/${item.id}`,
    directUrl: null,
    datePosted: a.published_at ? isoDate(a.published_at * 1000) : null,
    description: [
      section(a.functions_headline, a.functions),
      section(a.description_headline, a.description),
      section(a.desirable_headline, a.desirable),
      section(a.benefits_headline, a.benefits),
      section('About the company', a.projects),
    ]
      .filter(Boolean)
      .join('\n\n'),
    isRemote,
    salary: {
      min: salary ? (a.min_salary ?? null) : null,
      max: salary ? (a.max_salary ?? null) : null,
      currency: salary ? 'USD' : null,
      interval: salary ? 'monthly' : null,
    },
  };
}

export function createGetonbrdSource(options: FeedOptions = {}): JobSource {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now;
  return {
    id: 'getonbrd',
    label: 'Get on Board',
    needsBrowser: false,
    queryLanguages: ['base', 'es'],
    availability: async () => ({ ok: true }),
    async fetch(request, ctx) {
      const jobs: Job[] = [];
      const errors: string[] = [];
      const seen = new Set<string>();
      let requests = 0;
      for (const query of request.queries) {
        const from = jobs.length;
        try {
          for (let page = 1; page <= ctx.settings.maxPagesPerQuery; page++) {
            const url = `${API}?query=${encodeURIComponent(query)}&per_page=${PER_PAGE}&page=${page}&expand=${encodeURIComponent('["company"]')}`;
            requests++;
            const body = await getJson<{
              data: GobJob[];
              meta?: { total_pages?: number };
            }>(url, fetchImpl);
            let fresh = 0;
            for (const item of body.data) {
              const job = gobToJob(item);
              if (!isFresh(job.datePosted, ctx, now())) continue;
              fresh++;
              if (seen.has(item.id) || !wantsTitle(job.title, ctx)) continue;
              seen.add(item.id);
              jobs.push(job);
            }
            // Results are newest first: a page with nothing fresh ends the query.
            if (fresh === 0 || page >= (body.meta?.total_pages ?? 1)) break;
          }
        } catch (error) {
          errors.push(`Get on Board "${query}": ${errorText(error)}`);
        }
        // Get on Board has no place filter here: Latin America and remote.
        tagFound(jobs, from, query, 'Any');
      }
      return { jobs, errors, requests };
    },
  };
}
