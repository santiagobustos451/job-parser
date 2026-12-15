// Company job boards: Greenhouse, Lever and Ashby publish each company's open
// jobs as public JSON. The companies come from the user's list in settings
// (search.companyBoards, entries like "greenhouse:gitlab").
import type { JobSource } from '../source.ts';
import type { Job } from '../types.ts';
import { decodeEntities } from './linkedin-parse.ts';
import {
  errorText,
  getJson,
  htmlToText,
  isoDate,
  wantsTitle,
} from './feed-util.ts';
import type { FeedOptions } from './feed-util.ts';

export type BoardKind = 'greenhouse' | 'lever' | 'ashby';
const KINDS: BoardKind[] = ['greenhouse', 'lever', 'ashby'];

/** "greenhouse:gitlab" -> { kind, slug }; null when malformed. */
export function parseBoard(
  entry: string,
): { kind: BoardKind; slug: string } | null {
  const match =
    /^\s*(greenhouse|lever|ashby)\s*:\s*([A-Za-z0-9._-]+)\s*$/i.exec(entry);
  if (!match) return null;
  return { kind: match[1]!.toLowerCase() as BoardKind, slug: match[2]! };
}

export function isBoardKind(value: string): value is BoardKind {
  return (KINDS as string[]).includes(value);
}

const REMOTE = /\bremot[eo]\b|\banywhere\b|\bteletrabajo\b/i;
const HYBRID = /\bhybrid\b|\bh[ií]brido\b/i;

type GreenhouseJob = {
  id: number;
  title: string;
  company_name?: string;
  location?: { name?: string };
  absolute_url: string;
  first_published?: string;
  updated_at?: string;
  content?: string;
};

export function greenhouseToJob(item: GreenhouseJob, slug: string): Job {
  const location = item.location?.name?.trim() || null;
  return {
    source: 'company-boards',
    sourceId: `greenhouse:${slug}:${item.id}`,
    title: item.title.trim(),
    company: item.company_name ?? slug,
    location,
    url: item.absolute_url,
    directUrl: null,
    datePosted: isoDate(item.first_published ?? item.updated_at),
    // Greenhouse escapes the HTML once more.
    description: htmlToText(decodeEntities(item.content ?? '')),
    isRemote: location ? REMOTE.test(location) && !HYBRID.test(location) : null,
    salary: { min: null, max: null, currency: null, interval: null },
  };
}

type LeverJob = {
  id: string;
  text: string;
  categories?: { location?: string; allLocations?: string[] };
  workplaceType?: string;
  createdAt?: number;
  hostedUrl: string;
  descriptionPlain?: string;
  lists?: { text: string; content: string }[];
  additionalPlain?: string;
  salaryRange?: {
    min?: number;
    max?: number;
    currency?: string;
    interval?: string;
  };
};

export function leverToJob(item: LeverJob, slug: string): Job {
  const where =
    item.categories?.allLocations?.join('; ') ||
    item.categories?.location ||
    '';
  const mode = item.workplaceType;
  const range = item.salaryRange;
  return {
    source: 'company-boards',
    sourceId: `lever:${slug}:${item.id}`,
    title: item.text.trim(),
    company: slug,
    location:
      [mode === 'remote' ? 'Remote' : mode === 'hybrid' ? 'Hybrid' : '', where]
        .filter(Boolean)
        .join(', ') || null,
    url: item.hostedUrl,
    directUrl: null,
    datePosted: isoDate(item.createdAt),
    description: [
      item.descriptionPlain ?? '',
      ...(item.lists ?? []).map((l) => `${l.text}\n${htmlToText(l.content)}`),
      item.additionalPlain ?? '',
    ]
      .filter(Boolean)
      .join('\n\n'),
    isRemote:
      mode === 'remote'
        ? true
        : mode === 'onsite' || mode === 'hybrid'
          ? false
          : null,
    salary: {
      min: range?.min ?? null,
      max: range?.max ?? null,
      currency: range?.currency ?? null,
      interval: range?.interval ?? null,
    },
  };
}

type AshbyJob = {
  id: string;
  title: string;
  location?: string;
  secondaryLocations?: { location?: string }[];
  isRemote?: boolean;
  workplaceType?: string;
  publishedAt?: string;
  jobUrl: string;
  descriptionPlain?: string;
  isListed?: boolean;
  compensation?: {
    summaryComponents?: {
      compensationType?: string;
      interval?: string;
      currencyCode?: string | null;
      minValue?: number | null;
      maxValue?: number | null;
    }[];
  };
};

export function ashbyToJob(item: AshbyJob, slug: string): Job {
  const places = [
    item.location,
    ...(item.secondaryLocations ?? []).map((l) => l.location),
  ]
    .filter(Boolean)
    .join('; ');
  const mode = item.workplaceType?.toLowerCase();
  const pay = item.compensation?.summaryComponents?.find(
    (c) => c.compensationType === 'Salary' && (c.minValue || c.maxValue),
  );
  return {
    source: 'company-boards',
    sourceId: `ashby:${slug}:${item.id}`,
    title: item.title.trim(),
    company: slug,
    location:
      [mode === 'remote' ? 'Remote' : mode === 'hybrid' ? 'Hybrid' : '', places]
        .filter(Boolean)
        .join(', ') || null,
    url: item.jobUrl,
    directUrl: null,
    datePosted: isoDate(item.publishedAt),
    description: item.descriptionPlain ?? '',
    isRemote: mode === 'remote' ? true : mode ? false : (item.isRemote ?? null),
    salary: {
      min: pay?.minValue ?? null,
      max: pay?.maxValue ?? null,
      currency: pay?.currencyCode ?? null,
      interval:
        pay?.interval === '1 YEAR'
          ? 'yearly'
          : pay?.interval === '1 MONTH'
            ? 'monthly'
            : (pay?.interval ?? null),
    },
  };
}

async function readBoard(
  kind: BoardKind,
  slug: string,
  fetchImpl: typeof fetch,
): Promise<Job[]> {
  const name = encodeURIComponent(slug);
  switch (kind) {
    case 'greenhouse': {
      const body = await getJson<{ jobs: GreenhouseJob[] }>(
        `https://boards-api.greenhouse.io/v1/boards/${name}/jobs?content=true`,
        fetchImpl,
      );
      return body.jobs.map((j) => greenhouseToJob(j, slug));
    }
    case 'lever': {
      const body = await getJson<LeverJob[]>(
        `https://api.lever.co/v0/postings/${name}?mode=json`,
        fetchImpl,
      );
      return body.map((j) => leverToJob(j, slug));
    }
    case 'ashby': {
      const body = await getJson<{ jobs: AshbyJob[] }>(
        `https://api.ashbyhq.com/posting-api/job-board/${name}?includeCompensation=true`,
        fetchImpl,
      );
      return body.jobs
        .filter((j) => j.isListed !== false)
        .map((j) => ashbyToJob(j, slug));
    }
  }
}

export function createCompanyBoardsSource(
  options: FeedOptions = {},
): JobSource {
  const fetchImpl = options.fetchImpl ?? fetch;
  return {
    id: 'company-boards',
    label: 'Company job boards',
    needsBrowser: false,
    queryLanguages: ['base'],
    availability: async () => ({ ok: true }),
    async fetch(_request, ctx) {
      const jobs: Job[] = [];
      const errors: string[] = [];
      let requests = 0;
      for (const entry of ctx.settings.companyBoards) {
        const board = parseBoard(entry);
        if (!board) {
          errors.push(
            `Company boards: "${entry}" is not like "greenhouse:company"`,
          );
          continue;
        }
        try {
          requests++;
          // Company boards list every open job, not only new ones: no date window,
          // and jobs already saved cost nothing.
          for (const job of await readBoard(
            board.kind,
            board.slug,
            fetchImpl,
          )) {
            if (wantsTitle(job.title, ctx)) jobs.push(job);
          }
        } catch (error) {
          errors.push(`Company boards ${entry}: ${errorText(error)}`);
        }
      }
      return { jobs, errors, requests };
    },
  };
}
