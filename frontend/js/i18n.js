// The language of the interface: English, Spanish or Portuguese, chosen under Settings > Appearance.
//
// The English sentence in the code is the key: t('Save') looks 'Save' up in i18n/es.js or i18n/pt.js and
// falls back to the English itself. Only what the person reads goes through here. Never translate what is
// saved, sent to the API or compared in code (statuses, tab ids, option values, search words, region names):
// the language of the interface must not change how jobs are searched or matched.
import { es } from './i18n/es.js';
import { pt } from './i18n/pt.js';

/** Each language under its own name, so it can be found whatever the page is in. */
export const LANGUAGES = [
  ['en', 'English'],
  ['es', 'Español'],
  ['pt', 'Português'],
];

const DICTIONARIES = { es, pt };
// How dates and numbers are written when the browser itself is in another language.
const REGION = { en: 'en', es: 'es-AR', pt: 'pt-BR' };
const STORE = 'lang';

function firstLanguage() {
  let saved = null;
  try {
    saved = localStorage.getItem(STORE);
  } catch {
    // No storage: follow the browser.
  }
  const wanted = (saved || navigator.language || '').slice(0, 2).toLowerCase();
  return wanted in DICTIONARIES ? wanted : 'en';
}

let language = firstLanguage();
document.documentElement.lang = language;

export const getLanguage = () => language;

/** For `Intl` and `toLocale…`: the browser's own region when it speaks the chosen language. */
export function locale() {
  const own = (navigator.languages ?? []).find((tag) => tag.toLowerCase().startsWith(language));
  return own ?? REGION[language];
}

/** Changes the language at once. Pages listen for `language-changed` and draw themselves again. */
export function setLanguage(value) {
  language = value in DICTIONARIES ? value : 'en';
  localStorage.setItem(STORE, language);
  document.documentElement.lang = language;
  dispatchEvent(new Event('language-changed'));
}

/** A number as the chosen language writes it: 1,234 or 1.234. */
export const formatNumber = (value, options) => new Intl.NumberFormat(locale(), options).format(value);

/** Names in a sentence: "A, B and C" / "A, B y C" / "A, B e C". */
export const formatList = (items) => new Intl.ListFormat(locale(), { type: 'conjunction' }).format(items);

const english = (key) => key.split('##')[0];
const show = (value) => (typeof value === 'number' ? formatNumber(value) : String(value ?? ''));

function lookup(key) {
  const found = DICTIONARIES[language]?.[key];
  return typeof found === 'string' ? found : english(key);
}

/**
 * The sentence in the chosen language. `{name}` in it is replaced by `values.name`; numbers are written the
 * way the language writes them (pass a string for a year or an id). Two meanings of the same English words
 * get a note after `##` that is never shown: t('Search##verb').
 */
export function t(key, values) {
  const text = lookup(key);
  return values ? text.replace(/\{(\w+)\}/g, (whole, name) => (name in values ? show(values[name]) : whole)) : text;
}

/**
 * The same for a sentence with elements inside it, such as a link: returns the pieces in the order the
 * language puts them, for `h()` or `fill()`. tParts('Read the {manual} first.', { manual: h('a', …) })
 */
export function tParts(key, values = {}) {
  return lookup(key)
    .split(/\{(\w+)\}/)
    .map((piece, i) => {
      if (i % 2 === 0) return piece;
      const value = values[piece];
      return value instanceof Node ? value : name(piece, value);
    })
    .filter((piece) => piece !== '');
}

const name = (piece, value) => (value === undefined ? `{${piece}}` : show(value));

/**
 * One thing or several: tn(count, '{n} new job', '{n} new jobs'). `{n}` is the count. The sentence for
 * several is the key; its translation is a pair, ['{n} empleo nuevo', '{n} empleos nuevos'].
 */
export function tn(count, one, other, values) {
  const found = DICTIONARIES[language]?.[other];
  const [single, several] = Array.isArray(found) ? found : [english(one), english(other)];
  const text = count === 1 ? single : several;
  const all = { n: count, ...values };
  return text.replace(/\{(\w+)\}/g, (whole, key) => (key in all ? show(all[key]) : whole));
}

/**
 * Marks a sentence that is written down before it is shown (a list at the top of a file) so the check
 * finds it. It returns the English; pass it through t() where it is drawn.
 */
export const mark = (key) => key;
