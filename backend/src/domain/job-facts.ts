// Facts read from a job for display and sorting: how it is worked and how it pays.
import type { Job } from '../jobs/types.ts';
import { currenciesIn, homeCountry } from './countries.ts';
import { normalizeText } from './text.ts';

export type WorkMode = 'remote' | 'hybrid' | 'onsite';

const HYBRID =
  /\b(hybrid|hibrido|hibrida|semipresencial|semi presencial|[1-4] dias? presencial(es)?)\b/;
const REMOTE =
  /\b(remote|remoto|remota|teletrabajo|home office|100% remoto|work from home)\b/;
const ONSITE = /\b(on[- ]site|onsite|presencial)\b/;

/** Remote, hybrid or on-site; null when nothing says. */
export function workMode(
  job: Pick<Job, 'isRemote' | 'location' | 'title' | 'description'>,
): WorkMode | null {
  const head = normalizeText(`${job.location ?? ''} ${job.title}`);
  if (HYBRID.test(head)) return 'hybrid';
  if (job.isRemote === true) return 'remote';
  // The description's opening lines usually state the arrangement.
  const intro = normalizeText(job.description.slice(0, 800));
  if (job.isRemote === false) {
    return HYBRID.test(intro) ? 'hybrid' : 'onsite';
  }
  if (REMOTE.test(head)) return 'remote';
  if (HYBRID.test(intro)) return 'hybrid';
  if (ONSITE.test(head) || ONSITE.test(intro)) return 'onsite';
  if (REMOTE.test(intro)) return 'remote';
  return null;
}

/** Currencies that count as paid from abroad, except in a country that uses them. */
const FOREIGN = new Set(['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'CHF']);

const PER_MONTH: Record<string, number> = {
  hourly: 160,
  hour: 160,
  daily: 21,
  day: 21,
  weekly: 4.33,
  week: 4.33,
  monthly: 1,
  month: 1,
  yearly: 1 / 12,
  year: 1 / 12,
  annual: 1 / 12,
};

/** Currency named in a description when the board gives no salary fields. */
function currencyInText(text: string): string | null {
  if (/\b(usd|u\$s|us\$|dolares|dollars?)\b/i.test(normalizeText(text)))
    return 'USD';
  if (/\b(eur|euros?)\b|€/i.test(text)) return 'EUR';
  if (/\b(ars|pesos)\b/i.test(normalizeText(text))) {
    return (
      currenciesIn(normalizeText(text), homeCountry()?.currency ?? null).at(
        -1,
      ) ?? null
    );
  }
  return null;
}

export type PayFacts = {
  /** Currency of the stated pay, or named in the text; null when unknown. */
  currency: string | null;
  /** Paid in a foreign currency (USD, EUR...). */
  foreign: boolean;
  /** "USD 2,300-2,500 / month", or null when no amount is given. */
  text: string | null;
};

export function payFacts(job: Pick<Job, 'salary' | 'description'>): PayFacts {
  const { min, max, currency, interval } = job.salary;
  const code = currency?.toUpperCase() ?? currencyInText(job.description);
  let text: string | null = null;
  if (min !== null || max !== null) {
    const amounts = [
      ...new Set([min, max].filter((n): n is number => n !== null)),
    ].map((n) => Math.round(n).toLocaleString('en-US'));
    const per = interval
      ? ` / ${interval.replace(/ly$/, '').replace(/^dai$/, 'day')}`
      : '';
    text = `${code ?? ''} ${amounts.join('-')}${per}`.trim();
  }
  const foreign =
    code !== null &&
    FOREIGN.has(code) &&
    code !== (homeCountry()?.currency ?? null);
  return { currency: code, foreign, text };
}

/** Monthly equivalent of the highest stated amount, or null. */
export function monthlyPay(job: Pick<Job, 'salary'>): number | null {
  const amount = job.salary.max ?? job.salary.min;
  if (amount === null) return null;
  const factor =
    PER_MONTH[(job.salary.interval ?? 'monthly').toLowerCase()] ?? 1;
  return amount * factor;
}
