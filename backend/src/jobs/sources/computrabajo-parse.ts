// Pure helpers for the Computrabajo source: URLs, relative dates, detail JSON -> Job.
import { findCountry } from '../../domain/countries.ts';
import { normalizeText } from '../../domain/text.ts';
import type { Job } from '../types.ts';

type Country = { code: string; name: string; currency: string | null };

/** Computrabajo country subdomains. Only `ar` has been checked against the live site. */
const COUNTRIES: Record<string, Country> = {
  argentina: { code: 'ar', name: 'Argentina', currency: 'ARS' },
  mexico: { code: 'mx', name: 'México', currency: 'MXN' },
  colombia: { code: 'co', name: 'Colombia', currency: 'COP' },
  chile: { code: 'cl', name: 'Chile', currency: 'CLP' },
  peru: { code: 'pe', name: 'Perú', currency: 'PEN' },
  uruguay: { code: 'uy', name: 'Uruguay', currency: 'UYU' },
  ecuador: { code: 'ec', name: 'Ecuador', currency: 'USD' },
  venezuela: { code: 've', name: 'Venezuela', currency: null },
  bolivia: { code: 'bo', name: 'Bolivia', currency: null },
  paraguay: { code: 'py', name: 'Paraguay', currency: null },
  'costa rica': { code: 'cr', name: 'Costa Rica', currency: null },
  panama: { code: 'pa', name: 'Panamá', currency: null },
  guatemala: { code: 'gt', name: 'Guatemala', currency: null },
  honduras: { code: 'hn', name: 'Honduras', currency: null },
  nicaragua: { code: 'ni', name: 'Nicaragua', currency: null },
  'el salvador': { code: 'sv', name: 'El Salvador', currency: null },
  'republica dominicana': {
    code: 'do',
    name: 'República Dominicana',
    currency: null,
  },
  espana: { code: 'es', name: 'España', currency: 'EUR' },
};

export function countryFor(name: string): Country | null {
  const code = findCountry(name)?.code.toLowerCase();
  return Object.values(COUNTRIES).find((c) => c.code === code) ?? null;
}

/** ISO codes of the countries it has a site for. */
export const COMPUTRABAJO_COUNTRIES = Object.values(COUNTRIES).map((c) =>
  c.code.toUpperCase(),
);

export function searchBase(country: Country): string {
  return `https://${country.code}.computrabajo.com`;
}

function slug(value: string): string {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Search URL for one query and location. `location` is a target search
 * location: a city ("Córdoba" or "Córdoba, Argentina") or the literal "Remote".
 */
export function searchUrl(
  country: Country,
  query: string,
  location: string,
  page: number,
): string {
  const place =
    location === 'Remote' ? 'remoto' : slug(location.split(',')[0] ?? '');
  const path = `/trabajo-de-${slug(query)}${place ? `-en-${place}` : ''}`;
  return `${searchBase(country)}${path}${page > 1 ? `?p=${page}` : ''}`;
}

const UNIT_HOURS: [RegExp, number][] = [
  [/^horas?$/, 1],
  [/^dias?$/, 24],
  [/^semanas?$/, 24 * 7],
  [/^mes(es)?$/, 24 * 30],
];

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/**
 * "Hace 16 horas" -> 16, "Ayer" -> 24, "Más de 30 días" -> 744,
 * "19 de noviembre" -> hours since then. Null when the text is not understood.
 */
export function hoursSince(text: string, now = Date.now()): number | null {
  const normalized = normalizeText(text).replace(/\s+/g, ' ').trim();
  if (normalized === 'hoy') {
    return 0;
  }
  if (normalized === 'ayer') {
    return 24;
  }
  const over = /^mas de (\d+) dias$/.exec(normalized);
  if (over) {
    return (Number(over[1]) + 1) * 24;
  }
  const dated = /^(\d{1,2}) de ([a-z]+)$/.exec(normalized);
  const month = dated ? MONTHS.indexOf(dated[2] as string) : -1;
  if (dated && month >= 0) {
    const day = new Date(now);
    day.setHours(0, 0, 0, 0);
    day.setMonth(month, Number(dated[1]));
    // The site leaves the year out: a date to come was last year's.
    if (day.getTime() > now) day.setFullYear(day.getFullYear() - 1);
    return Math.round((now - day.getTime()) / 3_600_000);
  }
  const match = /^hace (\d+) (\S+)/.exec(normalized);
  if (!match) {
    return null;
  }
  const unit = UNIT_HOURS.find(([re]) => re.test(match[2] as string));
  return unit ? Number(match[1]) * unit[1] : null;
}

export type RawCard = {
  id: string;
  title: string;
  href: string;
  company: string | null;
  location: string | null;
  /** Free text on the card such as "Remoto" or "Presencial y remoto". */
  tags: string[];
  /** "Hace 16 horas" */
  age: string | null;
};

/** Shape of the detail JSON that we read. Everything else in it is ignored. */
export type DetailOffer = {
  o?: {
    ld?: string;
    ltr?: string;
    cn?: string;
    c?: string;
    l?: string;
    iwt?: number;
    /** First published. */
    pt?: string;
    /** Last renewed by the employer: the date the site shows. */
    dlu?: string;
    smin?: number;
    smax?: number;
    ur?: string;
  };
  c?: { cn?: string };
};

const REMOTE_WORDS =
  /\b(remot[oa]|remote|home ?office|teletrabajo|trabajo desde casa)\b/;
const HYBRID_WORDS = /\bh[ií]brid[oa]\b|\bhybrid\b|\bpresencial y remoto\b/;

/** iwt: 1 on-site, 2 remote, 3 hybrid. It sometimes disagrees with the title, so text is a second signal. */
function remoteFlag(
  iwt: number | undefined,
  text: string,
  tags: string[],
): boolean | null {
  if (iwt === 2) return true;
  if (iwt === 3) return false;
  const haystack = normalizeText(`${text} ${tags.join(' ')}`);
  if (HYBRID_WORDS.test(haystack)) return false;
  if (REMOTE_WORDS.test(haystack)) return true;
  return iwt === 1 ? false : null;
}

export function absoluteUrl(country: Country, href: string): string {
  const url = new URL(href, searchBase(country));
  url.hash = '';
  return url.href;
}

/** Employers type amounts like 2222 to get past the field: no monthly pay is this low. */
export const MIN_REAL_PAY_ARS = 200_000;

export function detailToJob(
  card: RawCard,
  detail: DetailOffer,
  country: Country,
): Job {
  const o = detail.o ?? {};
  const title = o.ltr?.trim() || card.title;
  const description = o.ld?.trim() ?? '';
  // The country is appended so the location filter can match "Argentina", as it does for JobSpy boards.
  const place = [o.c, o.l, country.name]
    .filter((p): p is string => !!p?.trim())
    .join(', ');
  const hasSalary =
    (o.smin ?? 0) > 0 &&
    (o.smax ?? 0) > 0 &&
    !(country.code === 'ar' && (o.smax as number) < MIN_REAL_PAY_ARS);
  return {
    source: 'computrabajo',
    sourceId: card.id,
    title,
    company: o.cn?.trim() || detail.c?.cn?.trim() || card.company,
    location: place,
    url: absoluteUrl(country, card.href),
    directUrl: null,
    datePosted: (o.dlu ?? o.pt)?.slice(0, 10) ?? null,
    description,
    isRemote: remoteFlag(
      o.iwt,
      `${title} ${description.slice(0, 400)}`,
      card.tags,
    ),
    salary: {
      min: hasSalary ? (o.smin as number) : null,
      max: hasSalary ? (o.smax as number) : null,
      currency: hasSalary ? country.currency : null,
      interval: null,
    },
  };
}
