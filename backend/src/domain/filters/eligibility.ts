import type { Job } from '../../jobs/types.ts';
import { normalizeText } from '../text.ts';

/** Can someone in the target's regions take this remote job? */
export type Eligibility = 'eligible' | 'unclear' | 'not_eligible';

/** Places that include every region. */
const OPEN_TO_ALL =
  /\b(worldwide|anywhere|any location|global(ly)?|work from anywhere|todo el mundo|cualquier (pais|lugar)|americas)\b/;

/** Phrases that tie a remote job to a place. Checked against normalized text. */
const RESTRICTED =
  /\b(us|u\.s\.|usa|united states|uk|eu|europe|canada|india|emea|apac)[- ](only|based|residents?|citizens?)\b|\b(must|need to|required to) (be|reside|live|be located|be based) (in|within) (the )?(us|u\.s\.|usa|united states|uk|united kingdom|eu|europe|european union|canada|india|australia|germany|spain|mexico|brazil|colombia|chile)\b|\b(authorized|authorization|eligible|eligibility|right) to work in (the )?(us|u\.s\.|usa|united states|uk|united kingdom|eu|europe|european union|canada|australia)\b|\bremote \(?(us|usa|united states|uk|eu|europe|canada|emea|india)\)?\b|\b(us|u\.s\.) (citizen|citizenship|work authorization|security clearance)\b|\bsolo (para )?residentes (de|en) (espana|mexico|colombia|chile|brasil|estados unidos)\b/;

/** Places that, alone in a remote job's location, close it to people elsewhere. */
const OTHER_PLACE =
  /\b(us|usa|u\.s\.|united states|north america|canada|uk|united kingdom|europe|eu|emea|apac|asia|india|australia|germany|france|spain|portugal|netherlands|poland|ireland|israel|philippines|pakistan|nigeria|south africa|new york|california|texas|london|berlin|toronto)\b/;

const ALIASES: Record<string, string[]> = {
  latam: ['latam', 'latin america', 'latinoamerica', 'america latina'],
  'latin america': [
    'latam',
    'latin america',
    'latinoamerica',
    'america latina',
  ],
  'south america': ['south america', 'sudamerica', 'america del sur'],
};

function regionWords(regions: string[]): string[] {
  return regions.flatMap((region) => {
    const key = normalizeText(region).trim();
    return key ? (ALIASES[key] ?? [key]) : [];
  });
}

/**
 * For a remote job: does its text open it to one of `regions`, close it to
 * another place, or say nothing? Jobs that are not remote are always eligible
 * (the location rules decide those).
 */
export function remoteEligibility(job: Job, regions: string[]): Eligibility {
  if (job.isRemote !== true) {
    return 'eligible';
  }
  const text = normalizeText(
    `${job.location ?? ''}\n${job.title}\n${job.description}`,
  );
  const words = regionWords(regions);
  const own = words.some((word) => text.includes(word));
  // Remote boards state who can apply in the location ("Remote (US only)", "Remote (Europe)").
  const place = normalizeText(job.location ?? '');
  if (
    OTHER_PLACE.test(place) &&
    !OPEN_TO_ALL.test(place) &&
    !words.some((word) => place.includes(word))
  ) {
    return 'not_eligible';
  }
  const restricted = RESTRICTED.test(text);
  if (restricted) {
    // "US only" next to "LATAM" is a mixed message: keep it, flagged.
    return own ? 'unclear' : 'not_eligible';
  }
  return own || OPEN_TO_ALL.test(text) ? 'eligible' : 'unclear';
}
