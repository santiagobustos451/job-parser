import { ApiError } from '../api/errors.ts';
import type { RemotePolicy, Target, TargetInput } from '../types/target.ts';
import { findCountry, homeCountry } from './countries.ts';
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

/**
 * Search words a model drafted, without the ones that only narrow a broader word of the same list
 * ("technical support" next to "support"): boards are searched broadly and the title filter narrows.
 */
export function broadQueries(queries: string[]): string[] {
  const split = queries.map(words);
  return queries.filter(
    (_, i) =>
      !split.some(
        (other, j) =>
          j !== i &&
          other.length > 0 &&
          other.length < split[i]!.length &&
          other.every((word) => split[i]!.includes(word)),
      ),
  );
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
/**
 * A target that names no places would keep almost nothing: only jobs that say "remote"
 * and no place. It starts with remote work from the home country (and Latin America there)
 * and offices in the person's own city, from the profile's "City, Country".
 */
export function withHomePlaces(
  input: TargetInput,
  location: string | null,
): TargetInput {
  if (input.remoteRegions.length > 0 || input.onsiteCities.length > 0) {
    return input;
  }
  // Before a country is chosen the rules behave as for Argentina.
  const country = homeCountry() ?? findCountry('Argentina');
  if (!country) return input;
  const remoteRegions = country.latinAmerica
    ? [country.name, 'LATAM']
    : [country.name];
  const [city, ...rest] = (location ?? '').split(',').map((p) => p.trim());
  const sameCountry =
    rest.length === 0 || findCountry(rest.at(-1)!) === country;
  const onsiteCities =
    city && city.length >= MIN_QUERY_LENGTH && sameCountry && !findCountry(city)
      ? [city]
      : [];
  return { ...input, remoteRegions, onsiteCities };
}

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
