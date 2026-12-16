// Decides what goes in each field of an application form. Code only: contact
// details and answers the user saved. What it cannot place is left to the user,
// to a saved answer the everyday model recognizes (recognize.ts) or, for open
// questions, to a draft by the writing model (draft.ts).
import type { MasterProfile } from '../../types/master-profile.ts';
import { containsTerm, normalizeText } from '../text.ts';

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
  maxLength: number | null;
};

export type FormAnswers = {
  firstName: string;
  lastName: string;
  github: string;
  portfolio: string;
  /** Plain amounts per month. */
  salaryUsd: string;
  salaryArs: string;
  noticePeriod: string;
  englishLevel: string;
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
  salaryArs: '',
  noticePeriod: '',
  englishLevel: '',
  workCountries: [],
  custom: [],
};

export type Fill = {
  key: string;
  value: string;
  source: 'profile' | 'answer' | 'letter' | 'recognized';
  /** Worth a second look before sending. */
  check: boolean;
};

export type Left = { key: string; reason: string; hint?: string };

export type MatchResult = {
  fills: Fill[];
  /** Open questions a draft can answer. */
  open: string[];
  /** Fields no rule knows; a saved answer may still fit. */
  unknown: string[];
  left: Left[];
};

/** Never filled, whatever is saved: secrets, official ids, and protected traits. */
const PRIVATE =
  /\b(password|contrasena|clave|captcha|ssn|social security|passport|pasaporte|dni|cuil|cuit|rut|cpf|curp|national id|tax id|documento|credit card|card number|tarjeta|cvv|iban|cbu|bank account|cuenta bancaria|gender|genero|sexo?|pronouns?|pronombres?|race|racial|ethnic\w*|etnia|hispanic|veteran|disabilit\w*|discapacidad|orientation|orientacion sexual|religion|marital|estado civil|birth|nacimiento|age|edad)\b/;

/** The field is about someone or something else, so the user's details do not go there. */
const SOMEONE_ELSE =
  /\b(referen\w+|referr\w+|referid\w*|emergency|emergencia|manager\w*|supervisor\w*|boss|jefe|recruiter|reclutador\w*|spouse|conyuge|employer|empleador|company|empresa|school|university|universidad|institution|institucion|friend|amig[oa]|colleague|user ?name|nombre de usuario|middle|preferred name|maiden)\b/;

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

const YES = new Set(['yes', 'si', 'y', 'true']);

/** The one option that means `value`, or null when none or several do. */
export function pickOption(options: string[], value: string): string | null {
  const wanted = normalizeText(value).trim();
  if (!wanted) return null;
  const clean = (text: string) =>
    normalizeText(text)
      .replace(/[^\p{L}\p{N}+ ]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const exact = options.filter((o) => clean(o) === clean(value));
  if (exact.length === 1) return exact[0]!;
  if (YES.has(wanted)) {
    const yes = options.filter((o) => YES.has(clean(o)));
    return yes.length === 1 ? yes[0]! : null;
  }
  const containing = options.filter((o) => containsTerm(o, value));
  return containing.length === 1 ? containing[0]! : null;
}

/** Words forms use for each level, best match first. */
const LEVEL_WORDS: Record<string, string[]> = {
  c2: ['C2', 'bilingual', 'bilingue', 'fluent', 'fluido', 'proficient'],
  c1: ['C1', 'advanced', 'avanzado', 'fluent', 'fluido'],
  b2: ['B2', 'upper intermediate', 'intermedio alto', 'intermedio avanzado'],
  b1: ['B1', 'intermediate', 'intermedio'],
  a2: ['A2', 'elementary', 'basic', 'basico'],
  a1: ['A1', 'beginner', 'basic', 'basico'],
};

type Found = Omit<Fill, 'key'> | { left: string; hint?: string } | null;

const left = (reason: string, hint?: string): Found =>
  hint ? { left: reason, hint } : { left: reason };

function salary(label: string, field: FormField, answers: FormAnswers): Found {
  if (/\b(current|actual|previous|last|ultim\w+|anterior)\b/.test(label)) {
    return left('asks for your current pay');
  }
  const ars = /\b(ars|pesos|argentin\w+)\b|\$ ?ars/.test(label);
  const usd = /\b(usd|u\$[sd]|us\$|dollars?|dolares)\b|us\$|u\$s/.test(label);
  const amount = ars ? answers.salaryArs : answers.salaryUsd;
  const hint = [
    answers.salaryUsd && `USD ${answers.salaryUsd}`,
    answers.salaryArs && `ARS ${answers.salaryArs}`,
  ]
    .filter(Boolean)
    .join(' or ');
  const saved = hint ? `you saved ${hint} a month` : undefined;
  if (!hint) return left('no salary saved');
  if (ars === usd) return left('does not say the currency', saved);
  if (!amount) return left('no salary saved in that currency', saved);
  if (field.options.length > 0) return left('pick the range', saved);
  if (/\b(hour\w*|hora|daily|day|dia)\b/.test(label)) {
    return left('asks for an hourly or daily rate', saved);
  }
  const yearly = /\b(annual\w*|year\w*|anual\w*|ano|yr)\b/.test(label);
  const monthly = /\b(month\w*|mensual\w*|mes)\b/.test(label);
  if (yearly) {
    // Argentine salaries have 13 payments, so only dollars are multiplied.
    const year = Number(amount) * 12;
    return ars || !Number.isFinite(year)
      ? left('asks for a yearly amount', saved)
      : { value: String(year), source: 'answer', check: true };
  }
  if (monthly) return { value: amount, source: 'answer', check: true };
  return field.kind === 'number'
    ? left('does not say monthly or yearly', saved)
    : {
        value: ars ? `ARS ${amount} por mes` : `USD ${amount} per month`,
        source: 'answer',
        check: true,
      };
}

function contact(
  label: string,
  field: FormField,
  cv: MasterProfile,
  answers: FormAnswers,
): Found {
  const { identity } = cv;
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
    /\b(country|area|dialing) code\b|\b(codigo|prefijo)\b|\bphone (type|extension)\b|\btipo de telefono\b/.test(
      label,
    ) ||
    auto === 'tel-country-code'
  ) {
    return left('pick the phone code');
  }
  if (
    field.kind === 'tel' ||
    says(
      /\b(phone|telephone|mobile|cell\w*|telefono|celular|movil|whatsapp)\b/,
      'tel',
    )
  ) {
    return profile(identity.phone, 'phone');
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
    if (asks(/\b(country|pais)\b/)) {
      if (asks(/\btime ?zone\b|\bzona horaria\b/)) return null;
      if (asks(/\b(city|ciudad)\b/)) {
        return profile(identity.location, 'location');
      }
    }
    if (says(/\b(city|ciudad|localidad)\b/, 'address-level2')) {
      return profile(places[0], 'city');
    }
    if (says(/\b(country|pais)\b/, 'country', 'country-name')) {
      return profile(places.length > 1 ? places.at(-1) : '', 'country');
    }
    if (
      says(
        /\b(location|ubicacion|lugar de residencia|where (are|do) you (located|based|live)|donde vivis|domicilio)\b/,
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
    .trim();
}

export const sameQuestion = (a: string, b: string): boolean =>
  cleanLabel(a) === cleanLabel(b);

/** Whether an answer to this question is worth saving for other companies' forms. */
export function isReusable(label: string, company: string | null): boolean {
  const words = cleanLabel(label);
  if (!words || PRIVATE.test(words) || CONDITIONAL.test(words)) return false;
  if (HEARD.test(words)) return true;
  return !ONE_COMPANY.test(words) && !(company && containsTerm(label, company));
}

function find(
  field: FormField,
  cv: MasterProfile,
  answers: FormAnswers,
  letter: string | null,
): Found | 'open' | 'unknown' {
  const label = cleanLabel(field.label);
  const words = label || normalizeText(field.name).replace(/[^a-z]+/g, ' ');

  if (PRIVATE.test(words)) return left('private, fill it in yourself');
  if (field.kind === 'checkbox') return left('read it and tick it yourself');
  if (!words.trim() && !field.autocomplete) return left('has no label');

  const own = answers.custom.find((c) => sameQuestion(c.question, field.label));
  if (own) return { value: own.answer, source: 'answer', check: false };

  if (CONDITIONAL.test(words)) return left('only if it applies to you');
  if (
    /\b(cover letter|carta de presentacion|motivation(al)? letter|carta de motivacion)\b/.test(
      words,
    ) &&
    (field.kind === 'textarea' || field.kind === 'text')
  ) {
    return letter
      ? { value: letter, source: 'letter', check: true }
      : left('no cover letter written for this job yet');
  }
  if (/\b(sponsor\w*|visa|patrocinio)\b/.test(words)) {
    return left('about visas, answer it yourself');
  }
  if (
    /\b(authori[sz]ed to work|legally|work (permit|authori[sz]ation)|right to work|eligible to work|permiso de trabajo|autorizad[oa] (para|a) trabajar)\b/.test(
      words,
    )
  ) {
    const home = cv.identity.location.split(',').at(-1)!.trim();
    const named = answers.workCountries.find(
      (c) =>
        containsTerm(label, c) ||
        (normalizeText(c) === normalizeText(home) &&
          /\b(country of residence|you( currently)? (reside|live))\b/.test(
            words,
          )),
    );
    return named
      ? { value: 'Yes', source: 'answer', check: true }
      : left('about a work permit, answer it yourself');
  }
  if (
    /\b(salar\w+|compensation|remunera\w+|sueldo|pretension\w*|pay (expectation|rate)\w*|expected (pay|rate)|desired pay)\b/.test(
      words,
    )
  ) {
    return salary(normalizeText(field.label), field, answers);
  }
  if (
    /\b(notice period|start date|(when|how soon) (can|could|would) you (start|join|begin)|available to start|availability to start|earliest start|preaviso|fecha de (inicio|ingreso)|disponibilidad (para )?(comenzar|empezar|iniciar|de inicio|de ingreso|inmediata))\b/.test(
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
  if (field.kind === 'combobox') {
    return { reason: 'a search list, pick it yourself' };
  }
  if (field.kind === 'number' && !/^-?\d+([.,]\d+)?$/.test(value.trim())) {
    return { reason: 'needs a number' };
  }
  if (field.kind === 'date') return { reason: 'pick the date yourself' };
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
): MatchResult {
  const result: MatchResult = { fills: [], open: [], unknown: [], left: [] };
  for (const field of fields) {
    const { key } = field;
    const found = find(field, cv, answers, letter);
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
      const fitted = fitValue(field, found.value);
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
