// Countries and currencies, named in the language of the interface. The list comes from the API (`settings.countries`).
import { h } from './dom.js';
import { getLanguage, t } from './i18n.js';

const name = (type, code) => new Intl.DisplayNames(getLanguage(), { type }).of(code);

export const countryName = (country) => name('region', country.code);
/** "peso argentino", or the code when the browser knows no name for it. */
export const currencyName = (code) => name('currency', code);

/** Time zones of countries where the browser is often set to another one's language. */
const ZONES = {
  Argentina: 'AR',
  Buenos_Aires: 'AR',
  Cordoba: 'AR',
  Asuncion: 'PY',
  Berlin: 'DE',
  Bogota: 'CO',
  Caracas: 'VE',
  Dublin: 'IE',
  Guayaquil: 'EC',
  La_Paz: 'BO',
  Lima: 'PE',
  Lisbon: 'PT',
  London: 'GB',
  Madrid: 'ES',
  Mexico_City: 'MX',
  Montevideo: 'UY',
  Paris: 'FR',
  Rome: 'IT',
  Santiago: 'CL',
  Sao_Paulo: 'BR',
};

/** Where this computer seems to be: its time zone, else the region of the browser's language. */
export function guessCountry(countries) {
  const zone = ZONES[Intl.DateTimeFormat().resolvedOptions().timeZone?.split('/')[1]];
  const codes = [zone, ...navigator.languages.map((tag) => new Intl.Locale(tag).region)];
  return codes.map((code) => countries.find((c) => c.code === code)).find(Boolean) ?? null;
}

/** A list of every country. `value` is the name the app keeps (in English), or null for none yet. */
export function countrySelect(countries, value) {
  const options = countries
    .map((country) => ({ value: country.name, label: countryName(country) }))
    .sort((a, b) => a.label.localeCompare(b.label, getLanguage()));
  // Until 1.1.0 the country was free text.
  if (value && !options.some((o) => o.value === value)) options.unshift({ value, label: value });
  return h(
    'select',
    { required: true, value: value ?? '' },
    value ? null : h('option', { value: '', disabled: true }, t('Choose a country')),
    options.map((o) => h('option', { value: o.value }, o.label)),
  );
}

/** A box for the city the person lives in. */
export function cityInput(value) {
  return h('input', { type: 'text', maxlength: 80, value: value ?? '', autocomplete: 'address-level2' });
}

/** Does the job board have jobs in the country of this name? */
export function covers(platform, countries, country) {
  return !platform.countries || platform.countries.includes(countries.find((c) => c.name === country)?.code);
}
