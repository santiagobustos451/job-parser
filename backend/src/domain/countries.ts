// The countries a person can say they live in, and what the rules need to know
// about each: its currency, its languages, and how postings write its name and
// its main cities.
import { containsTerm, normalizeText } from './text.ts';

export type Country = {
  /** In English, as job boards take it. */
  name: string;
  /** ISO 3166 code. */
  code: string;
  currency: string;
  /** ISO 639 codes of the languages its jobs are written in. */
  languages: string[];
  /** Every way a posting writes it, normalized; the name is one of them. */
  names: string[];
  /** Cities and areas a posting may ask people to live in, as regex parts. */
  cities: string[];
  /** Job forms in English usually come from abroad and pay in US dollars. */
  latinAmerica: boolean;
};

type Row = [
  name: string,
  code: string,
  currency: string,
  languages: string,
  otherNames?: string,
  cities?: string,
];

const LATIN_AMERICA: Row[] = [
  [
    'Argentina',
    'AR',
    'ARS',
    'es',
    '',
    'buenos aires|bs\\.? ?as|caba|gba|amba|capital federal|la plata|bahia blanca|mar del plata|rosario|santa fe|mendoza|tucuman|salta|neuquen|parana|san juan|san luis|zarate|campana|pilar|cordoba',
  ],
  ['Bolivia', 'BO', 'BOB', 'es', '', 'la paz|el alto|cochabamba|santa cruz'],
  [
    'Brazil',
    'BR',
    'BRL',
    'pt',
    'brasil',
    'sao paulo|rio de janeiro|belo horizonte|brasilia|curitiba|porto alegre|recife|salvador|fortaleza|campinas|florianopolis|goiania|manaus|barueri|osasco|joinville|blumenau',
  ],
  [
    'Chile',
    'CL',
    'CLP',
    'es',
    '',
    'santiago|region metropolitana|valparaiso|vina del mar|concepcion|antofagasta|temuco|la serena|iquique|rancagua',
  ],
  [
    'Colombia',
    'CO',
    'COP',
    'es',
    '',
    'bogota|medellin|cali|barranquilla|cartagena|bucaramanga|pereira|manizales|ibague|envigado',
  ],
  ['Costa Rica', 'CR', 'CRC', 'es', '', 'san jose|heredia|alajuela|cartago'],
  [
    'Dominican Republic',
    'DO',
    'DOP',
    'es',
    'republica dominicana',
    'santo domingo|santiago de los caballeros|punta cana',
  ],
  ['Ecuador', 'EC', 'USD', 'es', '', 'quito|guayaquil|cuenca|manta'],
  ['El Salvador', 'SV', 'USD', 'es', '', 'san salvador|santa tecla'],
  ['Guatemala', 'GT', 'GTQ', 'es', '', 'ciudad de guatemala|guatemala city'],
  ['Honduras', 'HN', 'HNL', 'es', '', 'tegucigalpa|san pedro sula'],
  [
    'Mexico',
    'MX',
    'MXN',
    'es',
    '',
    'cdmx|ciudad de mexico|mexico city|guadalajara|monterrey|puebla|queretaro|tijuana|leon|merida|cancun|toluca|chihuahua|hermosillo|nuevo leon|jalisco|estado de mexico',
  ],
  ['Nicaragua', 'NI', 'NIO', 'es', '', 'managua'],
  ['Panama', 'PA', 'USD', 'es', '', 'ciudad de panama|panama city'],
  ['Paraguay', 'PY', 'PYG', 'es', '', 'asuncion|ciudad del este|encarnacion'],
  ['Peru', 'PE', 'PEN', 'es', '', 'lima|arequipa|trujillo|cusco|callao|piura'],
  [
    'Uruguay',
    'UY',
    'UYU',
    'es',
    '',
    'montevideo|canelones|punta del este|maldonado',
  ],
  [
    'Venezuela',
    'VE',
    'VES',
    'es',
    '',
    'caracas|maracaibo|valencia|barquisimeto|maracay',
  ],
];

const ELSEWHERE: Row[] = [
  [
    'Australia',
    'AU',
    'AUD',
    'en',
    '',
    'sydney|melbourne|brisbane|perth|adelaide|canberra',
  ],
  ['Austria', 'AT', 'EUR', 'de'],
  ['Belgium', 'BE', 'EUR', 'nl fr', 'belgica'],
  ['Bulgaria', 'BG', 'EUR', 'bg'],
  [
    'Canada',
    'CA',
    'CAD',
    'en fr',
    '',
    'toronto|vancouver|montreal|calgary|ottawa|edmonton|ontario|quebec|british columbia|alberta',
  ],
  ['Croatia', 'HR', 'EUR', 'hr', 'croacia'],
  ['Cyprus', 'CY', 'EUR', 'el', 'chipre'],
  ['Czech Republic', 'CZ', 'CZK', 'cs', 'czechia|republica checa|chequia'],
  ['Denmark', 'DK', 'DKK', 'da', 'dinamarca'],
  ['Estonia', 'EE', 'EUR', 'et'],
  ['Finland', 'FI', 'EUR', 'fi', 'finlandia'],
  [
    'France',
    'FR',
    'EUR',
    'fr',
    'francia',
    'paris|lyon|marseille|toulouse|lille|bordeaux|nantes|ile-de-france',
  ],
  [
    'Germany',
    'DE',
    'EUR',
    'de',
    'alemania|deutschland',
    'berlin|munich|munchen|hamburg|frankfurt|cologne|koln|stuttgart|dusseldorf|leipzig',
  ],
  ['Greece', 'GR', 'EUR', 'el', 'grecia'],
  ['Hungary', 'HU', 'HUF', 'hu', 'hungria'],
  ['India', 'IN', 'INR', 'en'],
  ['Ireland', 'IE', 'EUR', 'en', 'irlanda', 'dublin|cork|galway|limerick'],
  ['Israel', 'IL', 'ILS', 'he'],
  [
    'Italy',
    'IT',
    'EUR',
    'it',
    'italia',
    'rome|roma|milan|milano|turin|torino|naples|napoli|bologna|florence|firenze|genoa|genova|verona|padova',
  ],
  ['Japan', 'JP', 'JPY', 'ja', 'japon'],
  ['Latvia', 'LV', 'EUR', 'lv', 'letonia'],
  ['Lithuania', 'LT', 'EUR', 'lt', 'lituania'],
  ['Luxembourg', 'LU', 'EUR', 'fr de', 'luxemburgo'],
  ['Malta', 'MT', 'EUR', 'en'],
  ['Morocco', 'MA', 'MAD', 'fr', 'marruecos'],
  ['Netherlands', 'NL', 'EUR', 'nl', 'paises bajos|holland'],
  ['New Zealand', 'NZ', 'NZD', 'en', 'nueva zelanda'],
  ['Nigeria', 'NG', 'NGN', 'en'],
  ['Norway', 'NO', 'NOK', 'no', 'noruega'],
  ['Pakistan', 'PK', 'PKR', 'en'],
  ['Philippines', 'PH', 'PHP', 'en', 'filipinas'],
  ['Poland', 'PL', 'PLN', 'pl', 'polonia'],
  [
    'Portugal',
    'PT',
    'EUR',
    'pt',
    '',
    'lisbon|lisboa|porto|braga|coimbra|aveiro|faro',
  ],
  ['Romania', 'RO', 'RON', 'ro', 'rumania'],
  ['Singapore', 'SG', 'SGD', 'en', 'singapur'],
  ['Slovakia', 'SK', 'EUR', 'sk', 'eslovaquia'],
  ['Slovenia', 'SI', 'EUR', 'sl', 'eslovenia'],
  ['South Africa', 'ZA', 'ZAR', 'en', 'sudafrica'],
  [
    'Spain',
    'ES',
    'EUR',
    'es',
    'espana',
    'madrid|barcelona|valencia|sevilla|seville|malaga|bilbao|zaragoza|alicante|murcia|vigo|granada|cordoba|cataluna|catalonia|pais vasco|andalucia',
  ],
  ['Sweden', 'SE', 'SEK', 'sv', 'suecia'],
  ['Switzerland', 'CH', 'CHF', 'de fr it', 'suiza'],
  ['Turkey', 'TR', 'TRY', 'tr', 'turquia|turkiye'],
  ['Ukraine', 'UA', 'UAH', 'uk', 'ucrania'],
  [
    'United Kingdom',
    'GB',
    'GBP',
    'en',
    'uk|reino unido|great britain|england|scotland|wales|northern ireland',
    'london|manchester|birmingham|leeds|glasgow|edinburgh|bristol|liverpool|cambridge|oxford|cardiff|belfast',
  ],
  [
    'United States',
    'US',
    'USD',
    'en',
    'us|usa|u.s.|estados unidos',
    'new york|nyc|san francisco|bay area|los angeles|chicago|houston|dallas|austin|seattle|boston|miami|atlanta|denver|philadelphia|phoenix|san diego|washington|california|texas|florida',
  ],
];

const toCountry =
  (latinAmerica: boolean) =>
  ([name, code, currency, languages, names = '', cities = '']: Row) => ({
    name,
    code,
    currency,
    languages: languages.split(' '),
    names: [normalizeText(name), ...names.split('|')].filter(Boolean),
    cities: cities.split('|').filter(Boolean),
    latinAmerica,
  });

export const COUNTRIES: readonly Country[] = [
  ...LATIN_AMERICA.map(toCountry(true)),
  ...ELSEWHERE.map(toCountry(false)),
].sort((a, b) => a.name.localeCompare(b.name));

/** By any of its names, or its code. */
export function findCountry(name: string): Country | null {
  const key = normalizeText(name).trim();
  return (
    COUNTRIES.find((c) => c.names.includes(key)) ??
    COUNTRIES.find((c) => c.code.toLowerCase() === key) ??
    null
  );
}

let home: Country | null = null;

/**
 * Where the user lives, for the rules about places, languages and currencies.
 * Set from the search settings when the app starts and when they change.
 */
export function setHomeCountry(name: string | null): void {
  home = name === null ? null : findCountry(name);
}

export const homeCountry = (): Country | null => home;

/**
 * Whether a job's place is in the user's country: it names the country, its code, one of its
 * cities, or the user's own city. Before a country is chosen, as for Argentina.
 */
export function inHomeCountry(location: string, city = ''): boolean {
  const country = home ?? findCountry('Argentina')!;
  const text = normalizeText(location);
  const mine = normalizeText(city).trim();
  return (
    namesPlace(text, [
      ...country.names,
      country.code.toLowerCase(),
      ...country.cities,
    ]) ||
    (mine !== '' && text.includes(mine))
  );
}

/** Does the text name one of these places? Short names ("eu", "us") only as whole words. */
export function namesPlace(text: string, places: string[]): boolean {
  return places.some(
    (place) =>
      place !== '' &&
      (place.length <= 4 ? containsTerm(text, place) : text.includes(place)),
  );
}

/** Every way forms name a currency. Checked against normalized text. */
const CURRENCY_WORDS: Record<string, string> = {
  ARS: '\\bars\\b|\\bargentin\\w+\\b',
  BRL: '\\b(brl|reais)\\b|r\\$',
  CLP: '\\bclp\\b|\\bpesos chilen\\w+',
  COP: '\\bcop\\b|\\bpesos colombian\\w+',
  DOP: '\\bdop\\b|\\bpesos dominican\\w+',
  EUR: '\\beur\\w*\\b|€',
  GBP: '\\bgbp\\b|\\bpounds?\\b|£',
  MXN: '\\bmxn\\b|\\bpesos mexican\\w+',
  PEN: '\\b(pen|soles)\\b',
  USD: '\\b(usd|dollars?|dolares)\\b|us\\$|u\\$[sd]',
  UYU: '\\buyu\\b|\\bpesos uruguay\\w+',
};
const PESOS = new Set(['ARS', 'CLP', 'COP', 'DOP', 'MXN', 'UYU']);
/** Where "dollars" may mean the country's own. */
const DOLLARS = new Set(['AUD', 'CAD', 'NZD', 'SGD']);

/**
 * The currencies a text names. "Pesos" alone are the ones of `local`, or
 * Argentine ones when the country has another currency.
 */
export function currenciesIn(text: string, local: string | null): string[] {
  const found = Object.entries(CURRENCY_WORDS)
    .filter(([, words]) => new RegExp(words).test(text))
    .map(([code]) => code);
  if (local && !CURRENCY_WORDS[local] && containsTerm(text, local)) {
    found.push(local);
  }
  // "Canadian dollars", or just "dollars" in Canada, are not the US ones.
  if (
    local &&
    DOLLARS.has(local) &&
    !/\busd\b|us ?\$|\bus dollars?\b/.test(text)
  ) {
    const usd = found.indexOf('USD');
    if (usd >= 0)
      found.splice(usd, 1, ...(found.includes(local) ? [] : [local]));
  }
  if (/\bpesos\b/.test(text) && !found.some((code) => PESOS.has(code))) {
    found.push(local && PESOS.has(local) ? local : 'ARS');
  }
  return found;
}
