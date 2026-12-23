// Repeated sections of a form (past jobs, studies, languages): which entry of
// the CV each block is about, and what goes in its fields. Code only.
import type { MasterProfile } from '../../types/master-profile.ts';
import { normalizeText } from '../text.ts';
import { pickOption } from './options.ts';
import type { FormField } from './match.ts';

/** A field of such a block that already has something in it. */
export type FilledField = {
  key: string;
  name: string;
  label: string;
  value: string;
};

type Group = 'experience' | 'education' | 'language';
type Row = { id: string; group: Group; part: string };

/** Which CV entry a field's block is about. */
type Entry = {
  group: Group;
  /** "Acme": tells equal fields of several blocks apart in the panel. */
  short: string;
  /** For the models. */
  note: string;
  organization: string;
  title: string;
  start: string;
  /** Null while it goes on. */
  end: string | null;
  status: string;
  level: string;
};

export type HistoryAnswer =
  | { value: string; check: boolean }
  | { left: string; hint?: string }
  /** For the models: the CV does not say it in these words. */
  | 'ask'
  | 'write'
  /** Right as it is, empty. */
  | 'skip';

const GROUPS: [Group, RegExp][] = [
  [
    'experience',
    /^(posts?|jobs?|experiences?|experiencias?|employments?|works?|trabajos?|empleos?|positions?|history|historial)$/,
  ],
  [
    'education',
    /^(educations?|educacion|educaciones|studies|estudios?|schools?|degrees?)$/,
  ],
  ['language', /^(languages?|idiomas?)$/],
];

const words = (text: string) =>
  normalizeText(text.replace(/([a-z])([A-Z])/g, '$1 $2'))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** "posts.0.seniority" or "experience[0][company]": its block and what is asked. */
export function rowOf(name: string): Row | null {
  const found = /^(.*?[a-z])[.[\]_-]+(\d{1,2})[.[\]_-]+(.+?)\]?$/i.exec(name);
  if (!found) return null;
  const last = words(found[1]!).split(' ').at(-1)!;
  const group = GROUPS.find(([, pattern]) => pattern.test(last))?.[0];
  return group
    ? { id: `${found[1]}.${found[2]}`, group, part: words(found[3]!) }
    : null;
}

const MONTHS = [
  ['enero', 'january'],
  ['febrero', 'february'],
  ['marzo', 'march'],
  ['abril', 'april'],
  ['mayo', 'may'],
  ['junio', 'june'],
  ['julio', 'july'],
  ['agosto', 'august'],
  ['septiembre', 'september', 'setiembre'],
  ['octubre', 'october'],
  ['noviembre', 'november'],
  ['diciembre', 'december'],
];

/** 1-12 from "Mayo", "may" or "05", or 0. */
export function monthNumber(text: string): number {
  const word = words(text);
  if (/^\d{1,2}$/.test(word)) return Number(word) <= 12 ? Number(word) : 0;
  if (word.length < 3) return 0;
  return MONTHS.findIndex((names) => names.some((n) => n.startsWith(word))) + 1;
}

/** The month as this field writes it. */
export function monthFor(
  month: number,
  options: string[],
  spanish: boolean,
): string {
  const option = options.find((o) => monthNumber(o) === month);
  const name = MONTHS[month - 1]![spanish ? 0 : 1]!;
  return option ?? name[0]!.toUpperCase() + name.slice(1);
}

const LANGUAGES = [
  ['Spanish', 'Español', 'Castellano'],
  ['English', 'Inglés'],
  ['Portuguese', 'Portugués'],
  ['Italian', 'Italiano'],
  ['French', 'Francés'],
  ['German', 'Alemán'],
];

const STATUS: Record<string, string[]> = {
  completed: [
    'Graduado',
    'Completo',
    'Completado',
    'Finalizado',
    'Graduated',
    'Completed',
    'Complete',
  ],
  // "In progress" and "Abandoned" both say something else: that is the user's call.
  paused: [
    'En pausa',
    'Pausado',
    'Paused',
    'On hold',
    'Incompleto',
    'Incomplete',
    'Trunco',
    'Interrumpido',
  ],
  in_progress: ['En curso', 'Cursando', 'In progress', 'Ongoing', 'Current'],
};

const years = (start: string, end: string | null) =>
  `${start} to ${end ?? 'now'}`;

function entriesOf(cv: MasterProfile, group: Group): Entry[] {
  const blank = {
    group,
    organization: '',
    start: '',
    end: '',
    status: '',
    level: '',
  };
  if (group === 'experience') {
    return cv.experience.map((e) => ({
      ...blank,
      short: e.organization,
      note: `About this past job only: ${e.role} at ${e.organization}, ${years(e.startDate, e.endDate)}`,
      organization: e.organization,
      title: e.role,
      start: e.startDate,
      end: e.endDate,
    }));
  }
  if (group === 'education') {
    return cv.education.map((e) => ({
      ...blank,
      short: e.title,
      note: `About these studies only: ${e.title} at ${e.institution}, ${years(e.startDate, e.endDate)}, ${e.status.replace('_', ' ')}`,
      organization: e.institution,
      title: e.title,
      start: e.startDate,
      end: e.status === 'in_progress' ? null : e.endDate,
      status: e.status,
    }));
  }
  return cv.languages.map((l) => ({
    ...blank,
    short: l.language,
    note: `About this language only: ${l.language}, ${l.level}`,
    title: l.language,
    level: l.level,
  }));
}

const ORGANIZATION =
  /\b(company|organi[sz]ation|employer|empresa|empleador|compania|institu\w+|intitu\w+|school|university|universidad|escuela)\b/;
const TITLE =
  /\b(title|titulo|role|job|puesto|position|cargo|degree|carrera|study|language|idioma)\b/;
/** Fields that name the company or job without being it. */
const NOT_NAME =
  /\b(type|tipo|industr\w+|area|sub ?area|seniority|jerarquia|level|nivel|status|estado|size|date|fecha|month|year|country|pais|location|descri\w+|actual|current\w*)\b/;

const isOrganization = (part: string) =>
  ORGANIZATION.test(part) && !NOT_NAME.test(part);
const isTitle = (part: string) =>
  TITLE.test(part) && !NOT_NAME.test(part) && !ORGANIZATION.test(part);

/** How much two names share, from 0 to 1. */
function alike(a: string, b: string): number {
  const [one, two] = [words(a), words(b)].map(
    (t) => new Set(t.split(' ').filter((w) => w.length > 2)),
  ) as [Set<string>, Set<string>];
  const shared = [...one].filter((w) => two.has(w)).length;
  return shared / Math.max(1, Math.min(one.size, two.size));
}

/** The CV entry each block of the form is about, by block id. */
export function matchRows(
  fields: FormField[],
  filled: FilledField[],
  cv: MasterProfile,
): Map<string, Entry> {
  const rows = new Map<
    string,
    { row: Row; known: { part: string; value: string }[]; parts: string[] }
  >();
  for (const f of [...fields, ...filled]) {
    const row = rowOf(f.name);
    if (!row) continue;
    const it = rows.get(row.id) ?? { row, known: [], parts: [] };
    rows.set(row.id, it);
    if ('value' in f) it.known.push({ part: row.part, value: f.value });
    else it.parts.push(row.part);
  }

  const result = new Map<string, Entry>();
  const used = new Set<string>();
  const take = (id: string, group: Group, index: number, entry: Entry) => {
    result.set(id, entry);
    used.add(`${group}${index}`);
  };
  const blank: string[] = [];
  for (const [id, { row, known, parts }] of rows) {
    const value = (is: (part: string) => boolean) =>
      known.find((k) => is(k.part))?.value ?? '';
    const organization = value(isOrganization);
    const title = value(isTitle);
    if (!organization && !title) {
      // Only a block that still asks for its name can be given any entry.
      if (parts.some((p) => isOrganization(p) || isTitle(p))) blank.push(id);
      continue;
    }
    const year = value((p) =>
      /\b(from|start|inicio|desde)\b.*\byear\b/.test(p),
    );
    const scored = entriesOf(cv, row.group)
      .map((entry, index) => {
        const names = LANGUAGES.find((l) => l.includes(entry.title));
        const same =
          (organization ? alike(organization, entry.organization) * 2 : 0) +
          (title
            ? names?.some((n) => words(n) === words(title))
              ? 2
              : alike(title, entry.title)
            : 0);
        return {
          entry,
          index,
          score:
            same + (same > 0 && year && entry.start.startsWith(year) ? 0.5 : 0),
        };
      })
      .filter((s) => !used.has(`${row.group}${s.index}`))
      .sort((a, b) => b.score - a.score);
    const [best, next] = scored;
    if (best && best.score >= 1 && best.score > (next?.score ?? 0)) {
      take(id, row.group, best.index, best.entry);
    }
  }
  for (const id of blank) {
    const { group } = rows.get(id)!.row;
    const entries = entriesOf(cv, group);
    const index = entries.findIndex((_, i) => !used.has(`${group}${i}`));
    if (index >= 0) take(id, group, index, entries[index]!);
  }
  return result;
}

const isStart = (text: string) =>
  /\b(from|start|inicio|desde|begin)\b/.test(text);
const isEnd = (text: string) =>
  /\b(to|end|until|hasta|fin|finali\w+|graduation)\b/.test(text);
const isMonth = (text: string) => /\b(month|mes)\b/.test(text);
const isYear = (text: string) => /\b(year|ano)\b/.test(text);

/** Which half of which date a part such as "from_month" is, or null. */
function dateOf(
  part: string,
  entry: Entry,
): { date: string | null; unit: 'month' | 'year' } | null {
  const unit = isMonth(part) ? 'month' : isYear(part) ? 'year' : null;
  if (!unit || (!isStart(part) && !isEnd(part))) return null;
  return { date: isStart(part) ? entry.start : entry.end, unit };
}

/** What goes in one field of a block. `home` is the country the user lives in. */
export function historyAnswer(
  field: FormField,
  entry: Entry,
  home: string,
): HistoryAnswer {
  const { part } = rowOf(field.name)!;
  const label = words(field.label);
  const asks = `${part} ${label}`;
  const spanish = !/\b(month|start date|end date)\b/.test(label);
  const first = (candidates: string[]) =>
    candidates.map((c) => pickOption(field.options, c)).find((o) => o) ?? null;

  if (field.kind === 'checkbox') {
    return /\b(actual\w*|current\w*|present)\b/.test(asks) && entry.end === null
      ? { left: 'still going on: tick it yourself' }
      : 'skip';
  }
  // A whole date in one box (type "date"): the first of the month the CV gives.
  if (field.kind === 'date' && (isStart(part) || isEnd(part))) {
    const whole = isStart(part) ? entry.start : entry.end;
    if (whole === null) return 'skip';
    const [year, month] = whole.split('-');
    return month
      ? { value: `${year}-${month}-01`, check: false }
      : { left: 'your CV only has the year', hint: year! };
  }
  const date = dateOf(part, entry);
  if (date) {
    if (date.date === null) return 'skip';
    const [year, month] = date.date.split('-');
    if (date.unit === 'year') return { value: year!, check: false };
    return month
      ? { value: monthFor(Number(month), field.options, spanish), check: false }
      : { left: 'your CV only has the year', hint: year! };
  }
  if (/\b(country|pais)\b/.test(asks)) return { value: home, check: true };
  if (
    /\b(descri\w+|responsib\w+|responsabilidades|tareas|duties|funciones|summary|resumen)\b/.test(
      asks,
    )
  ) {
    return entry.group === 'experience' ? 'write' : 'skip';
  }
  if (entry.group === 'language') {
    const names = LANGUAGES.find((l) => l.includes(entry.title)) ?? [
      entry.title,
    ];
    if (isTitle(part)) {
      const value = field.options.length
        ? first(names)
        : names[spanish ? 1 : 0];
      return value ? { value, check: false } : { left: 'pick the language' };
    }
    if (/\b(level|nivel)\b/.test(asks)) {
      const native = /\b(native|nativo|nativa|materna)\b/i.test(entry.level);
      return native && field.options.length
        ? ((o) => (o ? { value: o, check: false } : 'ask'))(
            first(['Nativo', 'Native', 'Lengua materna', 'Bilingüe']),
          )
        : 'ask';
    }
    return 'ask';
  }
  if (/\b(status|estado)\b/.test(asks)) {
    const value = field.options.length ? first(STATUS[entry.status]!) : null;
    return value
      ? { value, check: true }
      : { left: `your CV says ${entry.status.replace('_', ' ')}` };
  }
  if (isOrganization(part) || (!isTitle(part) && isOrganization(label))) {
    return {
      // Not in the list: some lists let you add it, so it is tried anyway.
      value:
        pickOption(field.options, entry.organization) ?? entry.organization,
      check: false,
    };
  }
  if (isTitle(part) || (!NOT_NAME.test(part) && isTitle(label))) {
    return { value: entry.title, check: true };
  }
  return 'ask';
}

/** Dates on the page that are not the ones in the CV, with the right value. */
export function wrongDates(
  filled: FilledField[],
  rows: Map<string, Entry>,
): { key: string; value: string }[] {
  return filled.flatMap(({ key, name, value }) => {
    const row = rowOf(name);
    const entry = row && rows.get(row.id);
    const date = entry ? dateOf(row.part, entry) : null;
    if (!date?.date) return [];
    const [year, month] = date.date.split('-');
    if (date.unit === 'year') {
      return /^\d{4}$/.test(value) && value !== year
        ? [{ key, value: year! }]
        : [];
    }
    const shown = monthNumber(value);
    if (!month || !shown || shown === Number(month)) return [];
    const english = MONTHS[shown - 1]!.indexOf(words(value)) === 1;
    return [
      {
        key,
        value: /^\d+$/.test(value.trim())
          ? month
          : monthFor(Number(month), [], !english),
      },
    ];
  });
}
