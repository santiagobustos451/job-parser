// Regions a target accepts remote jobs from. "Home" regions include the place
// the user lives in. "Away" ones do not: their jobs may ask people to live
// there, and may need a language the user does not speak. For someone who lives
// in Brazil or in Europe, their own country and Europe as a whole are home.
import { homeCountry, namesPlace } from '../countries.ts';
import { containsTerm, normalizeText } from '../text.ts';

const HOME_ALIASES: Record<string, string[]> = {
  latam: ['latam', 'latin america', 'latinoamerica', 'america latina'],
  'latin america': [
    'latam',
    'latin america',
    'latinoamerica',
    'america latina',
  ],
  'south america': ['south america', 'sudamerica', 'america del sur'],
};

/** Places with the right to work for an EU citizen. The UK is not one of them. */
const EUROPE = [
  'europe',
  'europa',
  'european union',
  'eu',
  'eea',
  'emea',
  'austria',
  'belgium',
  'bulgaria',
  'croatia',
  'cyprus',
  'czech republic',
  'czechia',
  'denmark',
  'estonia',
  'finland',
  'france',
  'germany',
  'greece',
  'hungary',
  'iceland',
  'ireland',
  'italy',
  'italia',
  'latvia',
  'liechtenstein',
  'lithuania',
  'luxembourg',
  'malta',
  'netherlands',
  'norway',
  'poland',
  'portugal',
  'romania',
  'slovakia',
  'slovenia',
  'spain',
  'espana',
  'sweden',
  'switzerland',
  // As LinkedIn writes them in Spanish.
  'union europea',
  'alemania',
  'belgica',
  'chipre',
  'croacia',
  'dinamarca',
  'eslovaquia',
  'eslovenia',
  'finlandia',
  'francia',
  'grecia',
  'hungria',
  'irlanda',
  'islandia',
  'letonia',
  'lituania',
  'luxemburgo',
  'noruega',
  'paises bajos',
  'polonia',
  'republica checa',
  'chequia',
  'rumania',
  'suecia',
  'suiza',
];

const AWAY: Record<string, { words: string[]; countries: string[] }> = {
  europe: { words: EUROPE, countries: ['Spain', 'Italy', 'Germany'] },
  brazil: { words: ['brazil', 'brasil'], countries: ['Brazil'] },
};
const AWAY_NAMES: Record<string, string> = {
  europa: 'europe',
  eu: 'europe',
  'european union': 'europe',
  brasil: 'brazil',
};

const keyOf = (region: string): string => {
  const key = normalizeText(region).trim();
  return AWAY_NAMES[key] ?? key;
};

/** Europe as a whole, which includes whoever lives in one of its countries. */
const ALL_EUROPE = [...EUROPE.slice(0, 6), 'union europea'];

/** The user's own country, and what includes it, when an away region covers it. */
function homeWithin(key: string): string[] {
  const names = homeCountry()?.names ?? [];
  if (!AWAY[key]?.words.some((word) => names.includes(word))) return [];
  return key === 'europe' ? [...names, ...ALL_EUROPE] : names;
}

export function homeWords(regions: string[]): string[] {
  const names = homeCountry()?.names ?? [];
  return regions.flatMap((region) => {
    const key = keyOf(region);
    if (!key) return [];
    if (AWAY[key]) return homeWithin(key);
    return names.includes(key) ? names : (HOME_ALIASES[key] ?? [key]);
  });
}

/** True when the region has places the user would have to move to. */
export function isAwayRegion(region: string): boolean {
  const key = keyOf(region);
  const names = homeCountry()?.names ?? [];
  return AWAY[key]?.words.some((word) => !names.includes(word)) ?? false;
}

/** The accepted away region this text names: "europe", "brazil" or null. */
export function awayRegion(text: string, regions: string[]): string | null {
  const keys = regions.map(keyOf);
  if (namesPlace(text, keys.flatMap(homeWithin))) return null;
  return (
    keys.find((key) => AWAY[key]?.words.some((w) => containsTerm(text, w))) ??
    null
  );
}

/** Places to look for office jobs in away regions, and whether Spanish words work there. */
export function movePlaces(
  regions: string[],
): { place: string; spanish: boolean }[] {
  const keys = new Set(regions.map(keyOf));
  const home = homeCountry()?.name;
  const places = [
    ...(keys.has('europe')
      ? [
          { place: 'Spain', spanish: true },
          { place: 'European Union', spanish: false },
        ]
      : []),
    ...(keys.has('brazil') ? [{ place: 'Brazil', spanish: false }] : []),
  ];
  return places.filter(({ place }) => place !== home);
}

/** Countries to ask boards about that search one country at a time. */
export function awayCountries(regions: string[]): string[] {
  return [
    ...new Set(regions.flatMap((r) => AWAY[keyOf(r)]?.countries ?? [])),
  ].filter((country) => country !== homeCountry()?.name);
}

/** Languages of away regions, besides the Spanish and English most jobs use. */
const LANGUAGES: Record<string, string> = {
  pt: 'portuguese|portugues|portugues brasileiro',
  de: 'german|deutsch',
  fr: 'french|francais',
  it: 'italian|italiano',
  nl: 'dutch',
  pl: 'polish',
  cs: 'czech',
  sv: 'swedish',
  da: 'danish',
  no: 'norwegian',
  fi: 'finnish',
  hu: 'hungarian',
  ro: 'romanian',
  el: 'greek',
  bg: 'bulgarian',
  hr: 'croatian',
};
const FLUENT =
  'fluent|fluency|fluente|fluently|native|nativo|nativa|advanced|avancado|business level|professional|proficient|proficiency|c1|c2|mandatory|required|must|obrigatorio|speaking|speaker|fliessend|muttersprach\\w*';
const OPTIONAL =
  /\b(plus|nice to have|bonus|preferred|preferably|desirable|desejavel|diferencial|advantage|asset|optional|not required|or (english|spanish))\b/;

/** Patterns for the languages above, without the ones of the user's own country. */
function languagePatterns(own: string[]) {
  const others = Object.entries(LANGUAGES)
    .filter(([code]) => !own.includes(code))
    .map(([, words]) => words)
    .join('|');
  return {
    needed: new RegExp(
      `\\b(${FLUENT})\\b[^.;\\n]{0,40}\\b(${others})\\b|\\b(${others})\\b[^.;\\n]{0,30}\\b(${FLUENT})\\b`,
      'g',
    ),
    /** "Java Developer with German", "Support Agent (Dutch speaking)". */
    inTitle: new RegExp(
      `\\b(with|con|and|y) (${others})\\b|\\b(${others})[- ]?(speaking|speaker)\\b`,
    ),
  };
}
const patterns = new Map<string, ReturnType<typeof languagePatterns>>();

/** Common words that Spanish and English do not share with these languages. */
const WRITTEN_IN: Record<string, string[]> = {
  pt: [
    'voce',
    'nao',
    'uma',
    'trabalho',
    'conhecimento',
    'equipe',
    'sua',
    'seu',
  ],
  de: ['und', 'wir', 'mit', 'fur', 'nicht', 'eine', 'deine', 'oder'],
  fr: ['nous', 'vous', 'avec', 'votre', 'une', 'dans', 'pour', 'sont'],
  it: ['della', 'sono', 'siamo', 'nella', 'lavoro', 'anche', 'gli', 'nostro'],
  nl: ['wij', 'het', 'een', 'voor', 'niet', 'jouw', 'zijn', 'van'],
};

/** "informação", "soluções": endings only Portuguese has. Place names are left out. */
const PORTUGUESE_WORD =
  /(?<!\p{L})(?!são(?!\p{L}))\p{L}+(?:ão|ãos|ões|ães)(?!\p{L})/gu;

/** True when the posting asks for such a language, or is written in one. */
export function needsOtherLanguage(
  title: string,
  description: string,
): boolean {
  const own = homeCountry()?.languages ?? [];
  const key = own.join();
  const { needed, inTitle } = patterns.get(key) ?? languagePatterns(own);
  patterns.set(key, { needed, inTitle });
  if (inTitle.test(normalizeText(title))) return true;
  const posting = `${title}\n${description}`;
  const text = normalizeText(posting);
  const portuguese = new Set(
    posting.normalize('NFC').toLowerCase().match(PORTUGUESE_WORD),
  );
  if (portuguese.size >= 4 && !own.includes('pt')) return true;
  if (
    Object.entries(WRITTEN_IN).some(
      ([code, words]) =>
        !own.includes(code) &&
        words.filter((w) => containsTerm(text, w)).length >= 5,
    )
  ) {
    return true;
  }
  return [...text.matchAll(needed)].some((match) => {
    // The words right after often soften it: "fluent Portuguese is a plus".
    const end = match.index + match[0].length;
    const sentence = text.slice(match.index, end + 60).split(/[.;\n]/)[0]!;
    const before = text
      .slice(Math.max(0, match.index - 25), match.index)
      .split(/[.;\n]/)
      .at(-1)!;
    return !OPTIONAL.test(sentence) && !OPTIONAL.test(before);
  });
}
