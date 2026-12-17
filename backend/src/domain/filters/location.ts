import type { Job } from '../../jobs/types.ts';
import type { Target } from '../../types/target.ts';
import { normalizeText } from '../text.ts';
import { needsPresence } from './presence.ts';
import { namesPlace } from '../countries.ts';
import { awayRegion, homeWords } from './regions.ts';

export type LocationRules = Pick<
  Target,
  'remotePolicy' | 'remoteRegions' | 'onsiteCities' | 'allowUnspecifiedRemote'
>;

const GENERIC_REMOTE_LOCATIONS = new Set([
  'remote',
  'remote work',
  'remote worldwide',
  'worldwide remote',
  'work from home',
  'home office',
  'wfh',
  'remoto',
  'desde casa',
  'anywhere',
  'anywhere in the world',
  'remote anywhere',
  'remote global',
]);

function mentionsAny(normalizedLocation: string, places: string[]): boolean {
  return places.some((place) => {
    const normalizedPlace = normalizeText(place).trim();
    return (
      normalizedPlace !== '' && normalizedLocation.includes(normalizedPlace)
    );
  });
}

function isGenericRemote(normalizedLocation: string): boolean {
  return GENERIC_REMOTE_LOCATIONS.has(
    normalizedLocation.replace(/[()[\],]/g, ''),
  );
}

/** How well the job's location matches the rules: explicit place, generic remote, or none. */
export function locationMatch(
  job: Job,
  rules: LocationRules,
): 'explicit' | 'generic' | 'none' {
  const location = normalizeText(job.location ?? '').trim();

  if (job.isRemote === true) {
    if (rules.remotePolicy === 'onsite_only' || needsPresence(job, rules)) {
      return 'none';
    }
    if (
      mentionsAny(location, rules.onsiteCities) ||
      mentionsAny(location, rules.remoteRegions) ||
      namesPlace(location, homeWords(rules.remoteRegions)) ||
      awayRegion(location, rules.remoteRegions) !== null
    ) {
      return 'explicit';
    }
    if (
      rules.allowUnspecifiedRemote &&
      (!location || isGenericRemote(location))
    ) {
      return 'generic';
    }
    return 'none';
  }

  if (rules.remotePolicy === 'remote_only') {
    return 'none';
  }
  // An office in an away region is possible too: the user would move there.
  return mentionsAny(location, rules.onsiteCities) ||
    awayRegion(location, rules.remoteRegions) !== null
    ? 'explicit'
    : 'none';
}

export function passesLocation(job: Job, rules: LocationRules): boolean {
  return locationMatch(job, rules) !== 'none';
}
