// Regions a target accepts remote jobs from. "Home" regions include the place
// the user lives in. "Away" ones do not: their jobs may ask people to live
// there, and may need a language the user does not speak.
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

export function homeWords(regions: string[]): string[] {
  return regions.flatMap((region) => {
    const key = keyOf(region);
    return key && !AWAY[key] ? (HOME_ALIASES[key] ?? [key]) : [];
  });
}

/** The accepted away region this text names: "europe", "brazil" or null. */
export function awayRegion(text: string, regions: string[]): string | null {
  return (
    regions
      .map(keyOf)
      .find((key) => AWAY[key]?.words.some((w) => containsTerm(text, w))) ??
    null
  );
}

/** Places to look for office jobs in away regions, and whether Spanish words work there. */
export function movePlaces(
  regions: string[],
): { place: string; spanish: boolean }[] {
  const keys = new Set(regions.map(keyOf));
  return [
    ...(keys.has('europe')
      ? [
          { place: 'Spain', spanish: true },
          { place: 'European Union', spanish: false },
        ]
      : []),
    ...(keys.has('brazil') ? [{ place: 'Brazil', spanish: false }] : []),
  ];
}

/** Countries to ask boards about that search one country at a time. */
export function awayCountries(regions: string[]): string[] {
  return [...new Set(regions.flatMap((r) => AWAY[keyOf(r)]?.countries ?? []))];
}

/** Languages of away regions, besides the Spanish and English most jobs use. */
const LANGUAGES =
  'portuguese|portugues|portugues brasileiro|german|deutsch|french|francais|italian|italiano|dutch|polish|czech|swedish|danish|norwegian|finnish|hungarian|romanian|greek|bulgarian|croatian';
const FLUENT =
  'fluent|fluency|fluente|fluently|native|nativo|nativa|advanced|avancado|business level|professional|proficient|proficiency|c1|c2|mandatory|required|must|obrigatorio|speaking|speaker|fliessend|muttersprach\\w*';
const NEEDS_LANGUAGE = new RegExp(
  `\\b(${FLUENT})\\b[^.;\\n]{0,40}\\b(${LANGUAGES})\\b|\\b(${LANGUAGES})\\b[^.;\\n]{0,30}\\b(${FLUENT})\\b`,
  'g',
);
const OPTIONAL =
  /\b(plus|nice to have|bonus|preferred|preferably|desirable|desejavel|diferencial|advantage|asset|optional|not required|or (english|spanish))\b/;

/** In a title: "Java Developer with German", "Support Agent (Dutch speaking)". */
const LANGUAGE_IN_TITLE = new RegExp(
  `\\b(with|con|and|y) (${LANGUAGES})\\b|\\b(${LANGUAGES})[- ]?(speaking|speaker)\\b`,
);

/** Common words that Spanish and English do not share with these languages. */
const WRITTEN_IN = [
  ['voce', 'nao', 'uma', 'trabalho', 'conhecimento', 'equipe', 'sua', 'seu'],
  ['und', 'wir', 'mit', 'fur', 'nicht', 'eine', 'deine', 'oder'],
  ['nous', 'vous', 'avec', 'votre', 'une', 'dans', 'pour', 'sont'],
  ['della', 'sono', 'siamo', 'nella', 'lavoro', 'anche', 'gli', 'nostro'],
  ['wij', 'het', 'een', 'voor', 'niet', 'jouw', 'zijn', 'van'],
];

/** "informação", "soluções": endings only Portuguese has. Place names are left out. */
const PORTUGUESE_WORD =
  /(?<!\p{L})(?!são(?!\p{L}))\p{L}+(?:ão|ãos|ões|ães)(?!\p{L})/gu;

/** True when the posting asks for such a language, or is written in one. */
export function needsOtherLanguage(
  title: string,
  description: string,
): boolean {
  if (LANGUAGE_IN_TITLE.test(normalizeText(title))) return true;
  const posting = `${title}\n${description}`;
  const text = normalizeText(posting);
  const portuguese = new Set(
    posting.normalize('NFC').toLowerCase().match(PORTUGUESE_WORD),
  );
  if (portuguese.size >= 4) return true;
  if (
    WRITTEN_IN.some(
      (words) => words.filter((w) => containsTerm(text, w)).length >= 5,
    )
  ) {
    return true;
  }
  return [...text.matchAll(NEEDS_LANGUAGE)].some((match) => {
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
