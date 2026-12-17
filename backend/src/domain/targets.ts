import { ApiError } from '../api/errors.ts';
import type { RemotePolicy, Target, TargetInput } from '../types/target.ts';
import { normalizeText, uniqueStrings } from './text.ts';

export const MAX_QUERIES = 10;
export const MIN_QUERY_LENGTH = 2;

const REMOTE_POLICIES: RemotePolicy[] = [
  'remote_ok',
  'remote_only',
  'onsite_only',
];

type Obj = Record<string, unknown>;

export function cleanQueries(queries: string[]): string[] {
  return uniqueStrings(queries.map((q) => q.replace(/^["']|["']$/g, '')))
    .filter((q) => q.length >= MIN_QUERY_LENGTH)
    .slice(0, MAX_QUERIES);
}

const LEVEL_WORDS = new Set([
  'senior',
  'junior',
  'ssr',
  'sr',
  'jr',
  'lead',
  'principal',
  'head',
]);
export const MAX_EXCLUDED = 6;

function words(text: string): string[] {
  return normalizeText(text)
    .split(/[^a-z0-9+#]+/)
    .filter(Boolean);
}

/**
 * Title exclusions silently drop jobs, so a model's suggestions are trimmed:
 * level words and words from the target's own titles/queries are removed, and at most
 * MAX_EXCLUDED remain. Used for drafted targets only; an explicit user request is kept.
 */
export function safeExclusions(excluded: string[], titles: string[]): string[] {
  const own = new Set(titles.flatMap(words));
  return excluded
    .filter((keyword) => {
      const parts = words(keyword);
      return (
        parts.length > 0 &&
        parts.every((w) => !LEVEL_WORDS.has(w)) &&
        parts.every((w) => !own.has(w))
      );
    })
    .slice(0, MAX_EXCLUDED);
}

/** Whether a title exclusion shares a word with the target's own titles or search words, and so would drop its own jobs. */
export function excludesOwnJobs(keyword: string, titles: string[]): boolean {
  const own = new Set(titles.flatMap(words));
  return words(keyword).some((w) => own.has(w));
}

/** Locations sent to the job boards. Remote regions are only used for filtering. */
export function searchLocations(target: Target): string[] {
  const locations: string[] = [];
  if (target.remotePolicy !== 'remote_only') {
    locations.push(...target.onsiteCities);
  }
  if (target.remotePolicy !== 'onsite_only') {
    locations.push('Remote');
  }
  return uniqueStrings(locations).filter((l) => l.length >= MIN_QUERY_LENGTH);
}

function stringList(
  field: string,
  value: unknown,
  fallback: string[] = [],
): string[] {
  if (value === undefined) {
    return fallback;
  }
  if (!Array.isArray(value) || value.some((v) => typeof v !== 'string')) {
    throw new ApiError(
      400,
      'invalid_target',
      `"${field}" must be an array of strings`,
    );
  }
  return uniqueStrings(value as string[]);
}

function bool(field: string, value: unknown, fallback: boolean): boolean {
  if (value === undefined) {
    return fallback;
  }
  if (typeof value !== 'boolean') {
    throw new ApiError(400, 'invalid_target', `"${field}" must be a boolean`);
  }
  return value;
}

/** Validates a full target body (POST/PUT). Missing optional fields get defaults. */
export function parseTargetInput(body: unknown): TargetInput {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'invalid_target', 'Body must be a JSON object');
  }
  const o = body as Obj;

  if (typeof o.name !== 'string' || o.name.trim() === '') {
    throw new ApiError(
      400,
      'invalid_target',
      '"name" must be a non-empty string',
    );
  }
  if (o.description !== undefined && typeof o.description !== 'string') {
    throw new ApiError(400, 'invalid_target', '"description" must be a string');
  }

  const searchTerms = stringList('searchTerms', o.searchTerms);
  if (searchTerms.length === 0) {
    throw new ApiError(
      400,
      'invalid_target',
      '"searchTerms" needs at least one term',
    );
  }

  const remotePolicy = (o.remotePolicy ?? 'remote_ok') as RemotePolicy;
  if (!REMOTE_POLICIES.includes(remotePolicy)) {
    throw new ApiError(
      400,
      'invalid_target',
      `"remotePolicy" must be one of: ${REMOTE_POLICIES.join(', ')}`,
    );
  }

  const onsiteCities = stringList('onsiteCities', o.onsiteCities);
  if (remotePolicy === 'onsite_only' && onsiteCities.length === 0) {
    throw new ApiError(
      400,
      'invalid_target',
      '"onsiteCities" is required when remotePolicy is onsite_only',
    );
  }

  const queries = cleanQueries(stringList('queries', o.queries, searchTerms));
  if (queries.length === 0) {
    throw new ApiError(
      400,
      'invalid_target',
      `"queries" needs at least one query of ${MIN_QUERY_LENGTH}+ characters`,
    );
  }

  const queriesEs = cleanQueries(stringList('queriesEs', o.queriesEs));

  return {
    name: o.name.trim(),
    description: (o.description as string | undefined)?.trim() ?? '',
    searchTerms,
    preferredKeywords: stringList('preferredKeywords', o.preferredKeywords),
    excludedTitleKeywords: stringList(
      'excludedTitleKeywords',
      o.excludedTitleKeywords,
    ),
    queries,
    queriesEs,
    remotePolicy,
    remoteRegions: stringList('remoteRegions', o.remoteRegions),
    onsiteCities,
    allowUnspecifiedRemote: bool(
      'allowUnspecifiedRemote',
      o.allowUnspecifiedRemote,
      true,
    ),
    enabled: bool('enabled', o.enabled, true),
  };
}
