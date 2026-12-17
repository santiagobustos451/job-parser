// Does a job flagged as remote still need the user in a city they do not live
// in? Boards get the flag wrong: LinkedIn's signed-out "remote" filter also
// returns office and hybrid jobs, so the posting's own words decide.
import type { Job } from '../../jobs/types.ts';
import type { Target } from '../../types/target.ts';
import { COUNTRIES, homeCountry, namesPlace } from '../countries.ts';
import type { Country } from '../countries.ts';
import { normalizeText } from '../text.ts';
import { awayRegion, homeWords } from './regions.ts';

/** Boards whose remote flag proves nothing without the posting's text. */
const UNRELIABLE_FLAG = new Set(['linkedin']);

/** The whole job is remote, whatever else the text mentions. */
const FULLY_REMOTE =
  /\b(100 ?% ?remot[eoa]|fully[- ]remote|full remote|remote[- ]first|work from anywhere|remoto full[- ]time|desde cualquier lugar)\b/;
const REMOTE =
  /\b(remote (position|role|job|opportunity|contractor)|(this is|we are looking for) a remote|work(ing|s)? remotely (from|in|on)|based remotely|trabajo remoto|puesto remoto|posicion remota|esquema remoto|trabajo desde casa|de manera remota)\b|\b(location|ubicacion|modalidad( de trabajo)?|lugar de trabajo|work setup|type of work|work ?place)\b[^.\n]{0,25}\b(remot[eoa]|home ?office)\b/;
const REMOTE_TITLE =
  /\b(remot[eoa]|home ?office|teletrabajo|work from home|wfh)\b/;

/** The job is done, at least on some days, in an office. */
const PRESENCE =
  /\b100 ?% ?presencial\b|\b(modalidad|esquema|formato|modelo|jornada)\b[^.\n]{0,30}\b(hibrid[oa]|presencial)\b|\b(hibrid[oa]|presencial) ?\(?\d ?x ?\d\b|\b\d ?x ?\d (hibrid[oa]|presencial)\b|\b(trabajo|puesto|posicion) (hibrid[oa]|presencial|en oficina)\b|\b(dias?|veces) (presencial(es)?|(por semana )?en (la |nuestra )?oficina)\b|\bhybrid (work|working|role|position|job|schedule|setup|office)\b|\b(work|working) (model|arrangement|mode|setup)[^.\n]{0,15}\bhybrid\b|\b(on-?site|in-office) (role|position|job|work)\b|\bdays? (a|per|each) week (in|at|from) (the|our) office\b|\boccasional office days\b/;
const PRESENCE_TITLE = /\b(hibrid[oa]|hybrid|presencial|on-?site)\b/;
/** "Hybrid, remote, or in-office": the person chooses. */
const CHOICE =
  /\b(remote|remoto)( work)?(,| or| o| \/) ?(hybrid|hibrido)\b|\b(hybrid|hibrido)(,| or| o) ?(remote|remoto)\b/;

/** "Based in <city>", for the cities of the user's country. */
const living = (places: string) =>
  new RegExp(
    `\\b(based|located|resid(e|ing)|liv(e|ing)) (in|within) [^.;\\n]{0,60}\\b(${places})\\b[^.;\\n]{0,60}|\\b(residir|residas|residencia|residentes?|vivir|vivas) (en|de) [^.;\\n]{0,40}\\b(${places})\\b[^.;\\n]{0,60}`,
    'g',
  );
const LIVING = new Map(
  COUNTRIES.filter((c) => c.cities.length > 0).map((c) => [
    c.code,
    living(c.cities.join('|')),
  ]),
);

/** Without a list of the country's cities, the one the job itself is in. */
function livingIn(country: Country | null, place: string): RegExp | null {
  const known = LIVING.get(country?.code ?? 'AR');
  if (known) return known;
  const city = place.includes(',') ? place.split(',')[0]!.trim() : '';
  return /^[\p{L} .'-]{3,40}$/u.test(city)
    ? living(city.replaceAll('.', '\\.'))
    : null;
}
/** Before "based in Buenos Aires": about the company, or only welcome. */
const NOT_ABOUT_YOU =
  /\b(company|startup|agency|firm|studio|office|offices|headquarters|headquartered|client|clients|team|teams|engineers|empresa|consultora|plus|deseable|preferen\w*|valora\w*)\b[^.;\n]*$/;

/**
 * True when a remote-flagged job asks to work or live in a place of the home
 * country outside `onsiteCities`. Jobs in away regions are not judged here:
 * moving there is an option.
 */
export function needsPresence(
  job: Job,
  rules: Pick<Target, 'onsiteCities' | 'remoteRegions'>,
): boolean {
  const cities = rules.onsiteCities.map((c) => normalizeText(c).trim());
  const place = normalizeText(job.location ?? '');
  if (
    namesPlace(place, cities) ||
    awayRegion(place, rules.remoteRegions) !== null
  ) {
    return false;
  }
  const title = normalizeText(job.title);
  const body = normalizeText(job.description);

  // Living there is asked for even when the work is remote.
  const asked = livingIn(homeCountry(), place);
  for (const match of asked ? body.matchAll(asked) : []) {
    const before = body.slice(Math.max(0, match.index - 50), match.index);
    if (!namesPlace(match[0], cities) && !NOT_ABOUT_YOU.test(before))
      return true;
  }

  if (FULLY_REMOTE.test(title) || FULLY_REMOTE.test(body)) return false;
  if (
    PRESENCE_TITLE.test(title) ||
    (PRESENCE.test(body) && !CHOICE.test(body))
  ) {
    // The office may be the one in the user's own city.
    return !namesPlace(`${title}\n${body}`, cities);
  }

  // A city in the location, and nothing that says the work is remote.
  const inACity =
    place.includes(',') && namesPlace(place, homeWords(rules.remoteRegions));
  return (
    UNRELIABLE_FLAG.has(job.source) &&
    inACity &&
    !REMOTE_TITLE.test(place) &&
    !REMOTE_TITLE.test(title) &&
    !REMOTE.test(body)
  );
}
