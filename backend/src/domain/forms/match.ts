// Decides what goes in each field of an application form. Code only: contact
// details and answers the user saved. What it cannot place is left to the user,
// to a saved answer the everyday model recognizes (recognize.ts) or, for open
// questions, to a draft by the writing model (draft.ts).
import type { MasterProfile } from '../../types/master-profile.ts';
import { currenciesIn, findCountry, homeCountry } from '../countries.ts';
import { containsTerm, normalizeText } from '../text.ts';
import {
  historyAnswer,
  matchRows,
  monthFor,
  rowOf,
  wrongDates,
} from './history.ts';
import type { FilledField } from './history.ts';
import { pickOption, YES } from './options.ts';

export { pickOption };

export const FIELD_KINDS = [
  'text',
  'textarea',
  'email',
  'tel',
  'url',
  'number',
  'date',
  'select',
  'radio',
  'combobox',
  'checkbox',
] as const;
export type FieldKind = (typeof FIELD_KINDS)[number];

export type FormField = {
  /** The extension's id for the field. */
  key: string;
  kind: FieldKind;
  label: string;
  /** The field's name and autocomplete attributes, when set. */
  name: string;
  autocomplete: string;
  options: string[];
  /** Takes several of its options. */
  multiple?: boolean;
  maxLength: number | null;
  /** Text around the field: its help text, placeholder and section title. */
  context?: string;
};

export type FormAnswers = {
  firstName: string;
  lastName: string;
  github: string;
  portfolio: string;
  /** Plain amounts per month. */
  salaryUsd: string;
  /** Gross, in the currency of the user's country. */
  salaryLocal: string;
  /** ISO code of that currency, as it was when the amount was saved. */
  salaryCurrency: string;
  noticePeriod: string;
  englishLevel: string;
  /** "Italian": stated in CVs and cover letters for jobs in Europe. */
  euCitizenship: string;
  /** Countries where the user may work without sponsorship. */
  workCountries: string[];
  custom: { id: string; question: string; answer: string }[];
};

export const EMPTY_ANSWERS: FormAnswers = {
  firstName: '',
  lastName: '',
  github: '',
  portfolio: '',
  salaryUsd: '',
  salaryLocal: '',
  salaryCurrency: '',
  noticePeriod: '',
  englishLevel: '',
  euCitizenship: '',
  workCountries: [],
  custom: [],
};

export type Fill = {
  key: string;
  /** A list for fields that take several options. */
  value: string | string[];
  source: 'profile' | 'answer' | 'letter' | 'recognized';
  /** Worth a second look before sending. */
  check: boolean;
  /** A guess: shown with a warning. */
  unsure?: boolean;
  /** What the everyday model thinks the field asks for. */
  about?: string;
};

export type Left = { key: string; reason: string; hint?: string };

export type MatchResult = {
  fills: Fill[];
  /** Open questions a draft can answer. */
  open: string[];
  /** Fields no rule knows; a saved answer may still fit. */
  unknown: string[];
  left: Left[];
  /** Fields about one past job, degree or language: which one, in short and for the models. */
  notes: { key: string; short: string; note: string }[];
  /** Dates already on the page that are not the ones in the CV. */
  wrong: { key: string; value: string }[];
  /** How many past jobs and studies the CV has: the extension adds that many blocks where a form lets it. */
  entries: { experience: number; education: number };
};

/** Never filled or saved: passwords and payment details. */
export const SECRET =
  /\b(password|contrasena|clave|captcha|credit card|card number|tarjeta|cvv|iban|cbu|bank account|cuenta bancaria)\b/;

/** Official ids and personal traits: filled only from an answer the user saved, never guessed. */
export const PERSONAL =
  /\b(ssn|social security|passport|pasaporte|dni|cuil|cuit|rut|cpf|curp|national id|tax id|documento|gender|genero|sexo?|pronouns?|pronombres?|race|racial|ethnic\w*|etnia|hispanic|veteran|disabilit\w*|discapacidad|deficiencia|raca|orientation|orientacion sexual|religion|marital|estado civil|birth|nacimiento|age|edad)\b/;

/** Other wordings of one personal question, so "DNI" also answers "N° de documento". */
const SAME_PERSONAL: RegExp[] = [
  /^(tu |your |el |numero de |nro |no |n[°º]? ?|de )*(dni|documento( nacional)?( de)?( identidad)?|national id( number)?)( number| numero)?( \(?sin puntos\)?)?$/,
  /^(tu |your |numero de |nro |no |n[°º]? ?|de )*(cuil|cuit|cuil cuit|cuit cuil|cuil o cuit|cuil \/ cuit|cuit \/ cuil)( number)?$/,
  /^(tu |your |numero de |nro |no |n[°º]? ?|de )*(passport|pasaporte)( number)?$/,
  /^(tu |your |what is your |cual es tu )*(gender|genero|sexo?)( identity)?$/,
  /^(tu |your |what are your |cuales son tus )*(pronouns?|pronombres?)$/,
  /^(tu |your |what is your |cual es tu )*(date of birth|birth ?date|birthday|fecha de nacimiento)$/,
  /^(tu |your |what is your |cual es tu )*(marital status|estado civil)$/,
  /^(tu |your |what is your |how old are you|cual es tu )*(age|edad)$/,
];

const BIRTH_DATE = SAME_PERSONAL[5]!;
const BIRTH_PART = /(day|month|year|dia|mes|anio|ano)\]?$/i;

/** One part of a date saved as "16/07/1990" or "1990-07-16". */
function birthPart(saved: string, field: FormField): string | null {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(saved.trim());
  const local = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(saved.trim());
  const [day, month, year] = iso
    ? [iso[3], iso[2], iso[1]]
    : local
      ? [local[1], local[2], local[3]]
      : [];
  if (!day || !month || !year || Number(month) > 12) return null;
  if (/(day|dia)\]?$/i.test(field.name)) {
    return pickOption(field.options, day) ?? String(Number(day));
  }
  return /(month|mes)\]?$/i.test(field.name)
    ? monthFor(Number(month), field.options, true)
    : year;
}

/** How forms write each gender; the first is for English text boxes, the second for Spanish ones. */
const GENDERS = [
  ['Male', 'Masculino', 'Man', 'Hombre', 'Varón', 'M'],
  ['Female', 'Femenino', 'Woman', 'Mujer', 'F'],
  ['Non-binary', 'No binario', 'Nonbinary', 'No binarie', 'X'],
];

/** The field is about someone or something else, so the user's details do not go there. */
export const SOMEONE_ELSE =
  /\b(referen\w+|referr\w+|referid\w*|emergency|emergencia|manager\w*|supervisor\w*|boss|jefe|recruiter|reclutador\w*|spouse|conyuge|employer|empleador|company|empresa|school|university|universidad|institution|institucion|friend|amig[oa]|conocid[oa]|persona|puesto|position|colleague|user ?name|nombre de usuario|middle|preferred name|maiden)\b/;

/** Only for some people, or about the answer before it. */
const CONDITIONAL = /^\(?(if|si) (?!you could\b)/;

/** Questions whose good answer changes with every company. */
const ONE_COMPANY =
  /^(why|por que)\b|\b(excites?|interest\w*|motiv\w*|interes\w*|values?|aligns?|cover letter)\b/;
const HEARD = /\b(hear|heard|learn|find out) about\b|\bte enteraste\b/;

const OPEN_START =
  /^(why|how|what|describe|tell|explain|share|por que|como|que|cual|describi\w*|conta\w*|cuenta\w*|explica\w*)\b/;
const OPTIONAL_REMARKS =
  /\b(additional (information|comments?)|anything else|comments?|comentarios?|informacion adicional|algo mas)\b/;

/** Words forms use for each level, best match first. */
const LEVEL_WORDS: Record<string, string[]> = {
  c2: [
    'C2',
    'bilingual',
    'bilingue',
    'fluent',
    'fluido',
    'proficient',
    'superior',
    'advanced high',
    'advanced',
    'avanzado',
  ],
  c1: ['C1', 'advanced', 'avanzado', 'fluent', 'fluido'],
  b2: ['B2', 'upper intermediate', 'intermedio alto', 'intermedio avanzado'],
  b1: ['B1', 'intermediate', 'intermedio'],
  a2: ['A2', 'elementary', 'basic', 'basico'],
  a1: ['A1', 'beginner', 'basic', 'basico'],
};

type Found =
  | (Omit<Fill, 'key' | 'value'> & { value: string })
  | { left: string; hint?: string }
  | null;

const left = (reason: string, hint?: string): Found =>
  hint ? { left: reason, hint } : { left: reason };

const SPANISH_PAY =
  /\b(remunera\w+|sueldo|salari(o|ales)|pretension\w*|pretendid\w+|bruto|neto|pesos)\b/;
/** Spanish or Portuguese: the form is from the user's own region. */
const SPANISH =
  /\b(remunera\w+|sueldo|salari(o|al|ales)|pretension\w*|pretendid\w+|renta|bruto|neto)\b/;

/**
 * Pay is per month unless the question says otherwise. When no currency is
 * named it is the user's own one, as local forms never say it; except in
 * English in Latin America, where such forms come from abroad.
 */
function salary(
  label: string,
  field: FormField,
  answers: FormAnswers,
  home: string,
): Found {
  if (/\b(current|actual|previous|last|ultim\w+|anterior)\b/.test(label)) {
    return left('asks for your current pay');
  }
  if (/\bgrowth\b/.test(label)) return left('not about a figure');
  const country = homeCountry() ?? findCountry(home);
  const local = country?.currency ?? (answers.salaryCurrency || null);
  // An amount saved while living somewhere else is in the wrong currency.
  const localAmount =
    answers.salaryCurrency && answers.salaryCurrency !== local
      ? ''
      : answers.salaryLocal;
  const saved = [
    answers.salaryUsd && `USD ${answers.salaryUsd}`,
    local !== 'USD' && localAmount && `${local ?? ''} ${localAmount}`.trim(),
  ]
    .filter(Boolean)
    .join(' or ');
  if (!saved) return left('no salary saved');
  const hint = `you saved ${saved} a month`;
  const currencies = currenciesIn(label, local);
  if (currencies.some((code) => code !== 'USD' && code !== local)) {
    return left('in another currency', hint);
  }

  const usd = currencies.includes('USD');
  const named =
    local !== 'USD' &&
    ((local !== null && currencies.includes(local)) ||
      /\b(local currency|moneda local|moeda local)\b/.test(label));
  const own =
    local !== 'USD' &&
    (named ||
      (!usd &&
        (SPANISH.test(label) ||
          (country !== null && !country.latinAmerica && localAmount !== ''))));
  if (own && usd) return left('names two currencies', hint);
  // In a text box the answer itself can say it is in dollars; a number cannot.
  if (
    !own &&
    !usd &&
    local !== 'USD' &&
    field.kind !== 'text' &&
    field.kind !== 'textarea'
  ) {
    return left('does not say the currency', hint);
  }
  const amount = own ? localAmount : answers.salaryUsd;
  if (!amount) return left('no salary saved in that currency', hint);
  if (field.options.length > 0) return left('pick the range', hint);
  // Gross and take-home pay differ for employees; the saved one is gross.
  if (
    own &&
    /\b(net|neto|neta|bolsillo|en mano|liquid[oa])\b/.test(label) &&
    !/\bbrut[oa]\b/.test(label)
  ) {
    return left('asks for take-home pay', hint);
  }
  if (/\b(hour\w*|por hora|daily|per day|por dia|diari\w+)\b/.test(label)) {
    return left('asks for an hourly or daily rate', hint);
  }
  if (/\b(annual\w*|year\w*|anual\w*|por ano|yr)\b/.test(label)) {
    // Many countries pay 13 or 14 salaries a year; English-speaking ones pay 12.
    const twelve = !own || country?.languages[0] === 'en';
    const year = Number(amount) * 12;
    return !twelve || !Number.isFinite(year)
      ? left('asks for a yearly amount', hint)
      : { value: String(year), source: 'answer', check: true };
  }
  // A bare number is enough when the question itself says what it is.
  const clear = (named || usd) && /\b(month\w*|mensual\w*|mes)\b/.test(label);
  return {
    value:
      clear || field.kind === 'number'
        ? amount
        : own
          ? `${local ?? ''} ${amount} ${SPANISH_PAY.test(label) ? 'por mes' : 'per month'}`.trim()
          : `USD ${amount} per month`,
    source: 'answer',
    check: true,
  };
}

/** Countries forms ask about; one the user did not list is a place they cannot work without a permit. */
const COUNTRIES =
  /\b(united states|u\.?s\.?a\.?|estados unidos|ee ?uu|canada|united kingdom|u\.?k\.?|great britain|england|reino unido|mexico|brazil|brasil|chile|colombia|peru|uruguay|paraguay|bolivia|ecuador|venezuela|costa rica|panama|australia|new zealand|nueva zelanda|india|japan|japon|china|singapore|singapur|philippines|filipinas|israel|turkey|turquia|south africa|sudafrica|nigeria|kenya|egypt|egipto|uae|united arab emirates|emiratos arabes|saudi arabia|ukraine|ucrania|serbia|russia|rusia)\b/;
const US = /\bU\.?S\.?(?![\w$])/;

/**
 * "Yes" or "No" to a question on work permits or visas, from the countries the
 * user saved. Null when it names no country, several that differ, or asks two
 * things at once.
 */
function permitAnswer(
  words: string,
  field: FormField,
  home: string,
  saved: string[],
  jobPlace: string | null,
): 'Yes' | 'No' | null {
  if (saved.length === 0) return null;
  const countries = saved.some((c) => /^europe(an union)?$/i.test(c.trim()))
    ? [...saved, 'EU', 'UE']
    : saved;
  const mayWork = countries.some(
    (c) =>
      containsTerm(field.label, c) ||
      (normalizeText(c) === normalizeText(home) &&
        /\b(country of residence|your current (location|country)|you( currently)? (reside|live))\b/.test(
          words,
        )),
  );
  // The user's own countries are taken out first, so any other one left counts.
  const rest = countries.reduce(
    (text, c) => text.replaceAll(normalizeText(c).trim() || ' ', ' '),
    normalizeText(field.label),
  );
  const mayNot = COUNTRIES.test(rest) || US.test(field.label);
  if (!mayWork && !mayNot && jobPlace) {
    // It names no country, so it is about the one the job is in.
    const label = `${field.label} (${jobPlace})`;
    return permitAnswer(words, { ...field, label }, home, saved, null);
  }
  if (mayWork === mayNot) return null;

  const without =
    /\b(without|sin)\b.{0,40}\b(sponsor\w*|visa|patrocinio)\b/.test(words);
  const needs =
    !without &&
    /\b(requir\w*|need\w*|necesit\w*|requer\w*|requier\w*)\b.{0,60}\b(sponsor\w*|visa|patrocinio|permit|permiso)\b/.test(
      words,
    );
  const able =
    /\b(authori[sz]ed|legally|eligible|right to work|entitled|autorizad[oa]|habilitad[oa]|can you|able to|podes|puedes|permiso de trabajo|work (permit|authori[sz]ation))\b/.test(
      words,
    );
  if (needs) {
    return /\b(authori[sz]ed|legally|eligible|right to work|autorizad[oa])\b/.test(
      words,
    )
      ? null
      : mayWork
        ? 'No'
        : 'Yes';
  }
  return able ? (mayWork ? 'Yes' : 'No') : null;
}

function contact(
  label: string,
  field: FormField,
  cv: MasterProfile,
  answers: FormAnswers,
): Found {
  const { identity } = cv;
  // Places and names inside a past job or a degree are not the user's own.
  if (/\b(posts?|educations?|experiences?|employments?)\b/i.test(field.name)) {
    return null;
  }
  const auto = field.autocomplete.toLowerCase().split(/\s+/).at(-1) ?? '';
  const says = (pattern: RegExp, ...tokens: string[]) =>
    tokens.includes(auto) || pattern.test(label);
  const profile = (value: string | undefined, what: string): Found =>
    value
      ? { value, source: 'profile', check: false }
      : left(`no ${what} saved`);

  if (
    field.kind === 'email' ||
    says(/\b(e ?mail|mail|correo( electronico)?)\b/, 'email')
  ) {
    return profile(identity.email, 'email');
  }
  if (says(/linkedin/)) return profile(identity.linkedin, 'LinkedIn link');
  if (says(/git ?hub/)) return profile(answers.github, 'GitHub link');
  if (
    says(
      /\b(portfolio|portafolio|website|web site|sitio web|personal (site|page)|pagina personal)\b/,
      'url',
    )
  ) {
    return profile(answers.portfolio, 'portfolio link');
  }
  if (
    /\b(country|area|dialing) code\b|\b(codigo(?! postal)|prefijo)\b|\bphone (type|extension)\b|\btipo de telefono\b/.test(
      label,
    ) ||
    auto === 'tel-country-code'
  ) {
    const mobile =
      /\b(tipo de telefono|phone type)\b/.test(label) &&
      ['Celular', 'Móvil', 'Mobile', 'Cell phone', 'Cell']
        .map((name) => pickOption(field.options, name))
        .find((o) => o !== null);
    return mobile
      ? { value: mobile, source: 'profile', check: false }
      : left('pick the phone code');
  }
  if (
    field.kind === 'tel' ||
    says(
      /\b(phone|telephone|mobile|cell\w*|telefono|celular|movil|whatsapp)\b/,
      'tel',
    )
  ) {
    // A box for digits only has its country code beside it.
    return field.kind === 'number'
      ? profile(
          identity.phone.replace(/^\+\d{1,3}\s/, '').replace(/\D/g, ''),
          'phone',
        )
      : profile(identity.phone, 'phone');
  }

  const names = identity.name.trim().split(/\s+/);
  const isFull =
    says(
      /\b(full|complete|legal) name\b|\bnombre (completo|y apellidos?)\b|\bnombres? y apellidos?\b|\bapellidos? y nombres?\b|\bfirst and last\b|^(your )?name$/,
      'name',
    ) &&
    !/\b(first|last) name\b/.test(label.replace('first and last name', ''));
  if (isFull) return profile(identity.name, 'name');
  const split = (saved: string, index: number): Found =>
    saved
      ? profile(saved, 'name')
      : names.length === 2
        ? profile(names[index], 'name')
        : left('unsure where your first name ends', identity.name);
  if (
    says(/\b(last|family) name\b|\bsurname\b|\bapellidos?\b/, 'family-name')
  ) {
    return split(answers.lastName, 1);
  }
  if (
    says(/\b(first|given) name\b|\bprimer nombre\b|^nombres?$/, 'given-name')
  ) {
    return split(answers.firstName, 0);
  }

  const places = identity.location.split(',').map((p) => p.trim());
  const isYesNo = field.options.some((o) => YES.has(normalizeText(o).trim()));
  if (!isYesNo) {
    const asks = (word: RegExp) => word.test(label);
    if (says(/\b(provincia|province|state)\b/, 'address-level1')) return null;
    if (asks(/\b(country|pais)\b/)) {
      if (asks(/\btime ?zone\b|\bzona horaria\b/)) return null;
      if (asks(/\b(city|ciudad)\b/)) {
        return profile(identity.location, 'location');
      }
    }
    if (says(/\b(city|ciudad|localidad)\b/, 'address-level2')) {
      // A search list needs the country too, to tell towns of the same name apart.
      return profile(
        field.kind === 'combobox' && field.options.length === 0
          ? identity.location
          : places[0],
        'city',
      );
    }
    if (says(/\b(country|pais)\b/, 'country', 'country-name')) {
      return profile(places.length > 1 ? places.at(-1) : '', 'country');
    }
    if (
      says(
        /\b(location|ubicacion|lugar de residencia|where (are|do) you (located|based|live)|donde vivis)\b/,
      )
    ) {
      return profile(identity.location, 'location');
    }
  }
  return null;
}

function cleanLabel(label: string): string {
  return normalizeText(label)
    .replace(/[*:_¿?¡!()[\]-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\d+ ?[.°]+ ?/, '');
}

/** A saved answer to the same personal question, worded for this field. */
function personalAnswer(
  words: string,
  field: FormField,
  answers: FormAnswers,
): string | null {
  const asks = SAME_PERSONAL.find((pattern) => pattern.test(words));
  const saved = answers.custom.find(
    (c) =>
      sameQuestion(c.question, field.label) ||
      asks?.test(cleanLabel(c.question)),
  )?.answer;
  if (saved === undefined) return null;
  const same = GENDERS.find((g) =>
    g.some((w) => normalizeText(w) === normalizeText(saved).trim()),
  );
  if (!same || !/\b(gender|genero|sexo?)\b/.test(words)) return saved;
  if (field.options.length === 0) {
    return /\b(genero|sexo)\b/.test(words) ? same[1]! : same[0]!;
  }
  return (
    [saved, ...same]
      .map((word) => pickOption(field.options, word))
      .find((option) => option !== null) ?? saved
  );
}

export const sameQuestion = (a: string, b: string): boolean =>
  cleanLabel(a) === cleanLabel(b);

/** Whether an answer to this question is worth saving for other companies' forms. */
export function isReusable(label: string, company: string | null): boolean {
  const words = cleanLabel(label);
  if (!words || SECRET.test(words) || CONDITIONAL.test(words)) return false;
  if (HEARD.test(words)) return true;
  return !ONE_COMPANY.test(words) && !(company && containsTerm(label, company));
}

function find(
  field: FormField,
  cv: MasterProfile,
  answers: FormAnswers,
  letter: string | null,
  jobPlace: string | null,
): Found | 'open' | 'unknown' {
  const label = cleanLabel(field.label);
  // "XX XXX XXX" is an example of the format, not a question.
  const isSample = /^[x\d\s().+-]*$/.test(label);
  const words =
    (!isSample && label) || normalizeText(field.name).replace(/[^a-z]+/g, ' ');

  if (SECRET.test(words)) return left('private, fill it in yourself');
  if (field.kind === 'checkbox') return left('read it and tick it yourself');
  if (!words.trim() && !field.autocomplete) {
    return field.context ? 'unknown' : left('has no label');
  }

  const own = answers.custom.find((c) => sameQuestion(c.question, field.label));
  if (own && !PERSONAL.test(words)) {
    return { value: own.answer, source: 'answer', check: false };
  }
  if (
    /\b(tipo de|type of|kind of) (documento|document|id)\b|\b(document|id) type\b/.test(
      words,
    )
  ) {
    const id = answers.custom.some((c) =>
      SAME_PERSONAL[0]!.test(cleanLabel(c.question)),
    );
    const option =
      id &&
      [
        'DNI',
        'Documento nacional de identidad',
        'Documento de identidad',
        'National ID',
      ]
        .map((name) => pickOption(field.options, name))
        .find((o) => o !== null);
    return option
      ? { value: option, source: 'answer', check: true }
      : left(
          id && field.options.length > 0
            ? 'pick the document type'
            : 'personal, and you have no saved answer for it',
        );
  }
  // A date of birth in three boxes: "bornObj.day".
  if (/(born|birth|nacim)/i.test(field.name) && BIRTH_PART.test(field.name)) {
    const saved = answers.custom.find((c) =>
      BIRTH_DATE.test(cleanLabel(c.question)),
    );
    const value = saved ? birthPart(saved.answer, field) : null;
    return value
      ? { value, source: 'answer', check: true }
      : left('personal, and you have no saved answer for it');
  }
  if (PERSONAL.test(words)) {
    const value = personalAnswer(words, field, answers);
    return value !== null
      ? { value, source: 'answer', check: true }
      : left('personal, and you have no saved answer for it');
  }

  if (CONDITIONAL.test(words)) return left('only if it applies to you');
  if (
    /\b(cover letter|carta de presentacion|motivation(al)? letter|carta de motivacion)\b/.test(
      words,
    ) &&
    (field.kind === 'textarea' || field.kind === 'text')
  ) {
    // Without one that fits, the writing model can write it here.
    return letter && letter.length <= (field.maxLength ?? Infinity)
      ? { value: letter, source: 'letter', check: true }
      : 'open';
  }
  const aboutVisa = /\b(sponsor\w*|visa|patrocinio)\b/.test(words);
  if (
    aboutVisa ||
    /\b(authori[sz]ed to work|legally|work (permit|authori[sz]ation)|right to work|eligible to work|permiso de trabajo|autorizad[oa] (para|a) trabajar)\b/.test(
      words,
    )
  ) {
    const value = permitAnswer(
      words,
      field,
      cv.identity.location.split(',').at(-1)!.trim(),
      answers.workCountries,
      jobPlace,
    );
    if (value) return { value, source: 'answer', check: true };
    return left(
      aboutVisa
        ? 'about visas, answer it yourself'
        : 'about a work permit, answer it yourself',
    );
  }
  if (
    /\b(salar\w+|compensation|remunera\w+|sueldo|renta|pretension\w*|pay (expectation|rate)\w*|expected (pay|rate)|desired pay)\b/.test(
      words,
    )
  ) {
    return salary(
      normalizeText(field.label),
      field,
      answers,
      cv.identity.location.split(',').at(-1)!.trim(),
    );
  }
  if (
    /\b(notice period|start date|(when|how soon) (can|could|would) you (start|join|begin)|available to start|availability to start|earliest start|preaviso|fecha de (inicio|ingreso)|disponibilidad (para )?(comenzar|empezar|iniciar|incorporar\w*|de inicio|de ingreso|inmediata))\b/.test(
      words,
    )
  ) {
    if (!answers.noticePeriod) return left('no notice period saved');
    return field.kind === 'date' || field.kind === 'number'
      ? left('pick it yourself', `you saved "${answers.noticePeriod}"`)
      : { value: answers.noticePeriod, source: 'answer', check: true };
  }
  if (
    /\b(english|ingles)\b/.test(words) &&
    /\b(level|proficien\w*|fluen\w*|nivel|skills?|dominio)\b/.test(words)
  ) {
    const level =
      answers.englishLevel ||
      cv.languages.find((l) =>
        /^(english|ingles)$/.test(normalizeText(l.language).trim()),
      )?.level ||
      '';
    if (!level) return left('no English level saved');
    if (field.options.length === 0) {
      return { value: level, source: 'answer', check: false };
    }
    const code = /\b[abc][12]\b/.exec(normalizeText(level))?.[0];
    const option = [level, ...(code ? LEVEL_WORDS[code]! : [])]
      .map((word) => pickOption(field.options, word))
      .find((o) => o !== null);
    return option
      ? { value: option, source: 'answer', check: true }
      : left('pick the level', `you saved "${level}"`);
  }

  // Long sentences that merely mention an email or a city are not contact fields.
  if (!SOMEONE_ELSE.test(words) && words.length <= 80) {
    const found = contact(words, field, cv, answers);
    if (found) return found;
  }

  if (OPTIONAL_REMARKS.test(words)) return left('optional');
  const isText = field.kind === 'textarea' || field.kind === 'text';
  if (
    field.kind === 'textarea' ||
    (isText && OPEN_START.test(label) && label.length >= 25)
  ) {
    return 'open';
  }
  return 'unknown';
}

/** Fits a value to the field, or says why it cannot go there. */
export function fitValue(
  field: FormField,
  value: string,
): { value: string } | { reason: string } {
  if (field.options.length > 0) {
    const option = pickOption(field.options, value);
    return option ? { value: option } : { reason: 'none of the options fits' };
  }
  if (field.kind === 'number' && !/^-?\d+([.,]\d+)?$/.test(value.trim())) {
    return { reason: 'needs a number' };
  }
  // A date box takes a whole date (YYYY-MM-DD), as past jobs' dates are given; anything else is for the user.
  if (field.kind === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return { reason: 'pick the date yourself' };
  }
  if (field.maxLength !== null && value.length > field.maxLength) {
    return { reason: `longer than the ${field.maxLength} characters allowed` };
  }
  return { value };
}

export function matchForm(
  fields: FormField[],
  cv: MasterProfile,
  answers: FormAnswers,
  letter: string | null,
  /** Where the job is, for questions about working "there". */
  jobPlace: string | null = null,
  /** Fields of repeated blocks that already have something in them. */
  filled: FilledField[] = [],
): MatchResult {
  const rows = matchRows(fields, filled, cv);
  const result: MatchResult = {
    fills: [],
    open: [],
    unknown: [],
    left: [],
    notes: [],
    wrong: wrongDates(filled, rows),
    entries: {
      experience: cv.experience.length,
      education: cv.education.length,
    },
  };
  const home = cv.identity.location.split(',').at(-1)!.trim();
  for (const { key, name } of [...fields, ...filled]) {
    const entry = rows.get(rowOf(name)?.id ?? '');
    if (entry) result.notes.push({ key, short: entry.short, note: entry.note });
  }
  for (const field of fields) {
    const { key } = field;
    const entry = rows.get(rowOf(field.name)?.id ?? '');
    const past = entry && historyAnswer(field, entry, home);
    if (past === 'skip') continue;
    const found: ReturnType<typeof find> = !past
      ? find(field, cv, answers, letter, jobPlace)
      : past === 'write'
        ? 'open'
        : past === 'ask'
          ? 'unknown'
          : 'value' in past
            ? { ...past, source: 'profile' }
            : past;
    if (found === 'open') {
      result.open.push(key);
    } else if (found === 'unknown' || found === null) {
      result.unknown.push(key);
    } else if ('left' in found) {
      result.left.push({
        key,
        reason: found.left,
        ...(found.hint ? { hint: found.hint } : {}),
      });
    } else {
      // A school missing from a list that lets you add it is typed there.
      const fitted =
        entry && field.kind === 'combobox'
          ? { value: pickOption(field.options, found.value) ?? found.value }
          : fitValue(field, found.value);
      if ('value' in fitted) {
        result.fills.push({ key, ...found, value: fitted.value });
      } else {
        result.left.push({
          key,
          reason: fitted.reason,
          // A whole letter is too long to be a hint.
          ...(found.value.length <= 120 ? { hint: found.value } : {}),
        });
      }
    }
  }
  return result;
}
