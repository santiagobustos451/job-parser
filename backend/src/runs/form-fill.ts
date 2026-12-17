// Form filling for the browser extension: which job a page belongs to, what goes
// in each field, drafts for open questions, and the files to attach.
import { ApiError } from '../api/errors.ts';
import { listDocuments } from '../db/repos/documents.ts';
import type { StoredDocument } from '../db/repos/documents.ts';
import { listApplyPages } from '../db/repos/jobs.ts';
import { getProfile } from '../db/repos/profile.ts';
import { getFormAnswers } from '../db/repos/settings.ts';
import { documentHtml, fileName, plainText } from '../domain/document-html.ts';
import { draftAnswers } from '../domain/forms/draft.ts';
import {
  FIELD_KINDS,
  isReusable,
  matchForm,
  sameQuestion,
} from '../domain/forms/match.ts';
import type {
  Fill,
  FormAnswers,
  FormField,
  MatchResult,
} from '../domain/forms/match.ts';
import { recognizeFields } from '../domain/forms/recognize.ts';
import type { Recognized } from '../domain/forms/recognize.ts';
import type { FilledField } from '../domain/forms/history.ts';
import type { OpenQuestion } from '../domain/forms/draft.ts';
import type { StoredJob } from '../jobs/types.ts';
import type { LLMProvider } from '../llm/provider.ts';

const MAX_FIELDS = 200;
const MAX_LABEL = 600;
const MAX_QUESTIONS = 10;

type Obj = Record<string, unknown>;

const bad = (message: string) => new ApiError(400, 'invalid_body', message);
const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';
const length = (value: unknown) =>
  Number.isInteger(value) && (value as number) > 0 ? (value as number) : null;

function items(value: unknown, what: string, max: number): Obj[] {
  if (!Array.isArray(value) || value.length > max) {
    throw bad(`"${what}" must be an array of at most ${max} items`);
  }
  return value.map((item) => {
    if (!item || typeof item !== 'object' || !text((item as Obj).key, 60)) {
      throw bad(`every item of "${what}" needs a "key"`);
    }
    return item as Obj;
  });
}

export function parseFields(value: unknown): FormField[] {
  return items(value, 'fields', MAX_FIELDS).map((o) => {
    const kind = FIELD_KINDS.find((k) => k === o.kind);
    if (!kind) throw bad(`unknown field kind "${text(o.kind, 30)}"`);
    return {
      key: text(o.key, 60),
      kind,
      label: text(o.label, MAX_LABEL),
      name: text(o.name, 120),
      autocomplete: text(o.autocomplete, 60),
      options: Array.isArray(o.options)
        ? o.options
            .slice(0, 400)
            .map((v) => text(v, 200))
            .filter(Boolean)
        : [],
      ...(o.multiple === true ? { multiple: true } : {}),
      maxLength: length(o.maxLength),
      context: text(o.context, 300),
    };
  });
}

/** Repeated blocks (past jobs, studies) that already have something in them. */
export function parseFilled(value: unknown): FilledField[] {
  return value === undefined
    ? []
    : items(value, 'filled', MAX_FIELDS).map((o) => ({
        key: text(o.key, 60),
        name: text(o.name, 120),
        label: text(o.label, MAX_LABEL),
        value: text(o.value, 300),
      }));
}

export function parseQuestions(value: unknown): OpenQuestion[] {
  return items(value, 'questions', MAX_QUESTIONS).map((o) => ({
    key: text(o.key, 60),
    label: text(o.label, MAX_LABEL),
    maxLength: length(o.maxLength),
    ...(text(o.about, 300) ? { about: text(o.about, 300) } : {}),
    ...(text(o.instruction, 500)
      ? {
          instruction: text(o.instruction, 500),
          current: text(o.current, 6000),
        }
      : {}),
  }));
}

const ANSWER_TEXTS = [
  'firstName',
  'lastName',
  'github',
  'portfolio',
  'salaryUsd',
  'salaryLocal',
  'salaryCurrency',
  'noticePeriod',
  'englishLevel',
  'euCitizenship',
] as const;

export function parseAnswers(body: unknown): FormAnswers {
  const o = (body && typeof body === 'object' ? body : {}) as Obj;
  const next = { ...getFormAnswers() };
  for (const field of ANSWER_TEXTS) {
    if (o[field] === undefined) continue;
    if (typeof o[field] !== 'string') throw bad(`"${field}" must be a string`);
    next[field] = text(o[field], 300);
  }
  for (const field of ['salaryUsd', 'salaryLocal'] as const) {
    if (next[field] && !/^\d+$/.test(next[field])) {
      throw bad(`"${field}" must be a whole number, without symbols or dots`);
    }
  }
  if (!/^([A-Z]{3})?$/.test(next.salaryCurrency)) {
    throw bad('"salaryCurrency" must be a code of three letters, like ARS');
  }
  if (o.workCountries !== undefined) {
    if (!Array.isArray(o.workCountries)) {
      throw bad('"workCountries" must be a list');
    }
    next.workCountries = o.workCountries
      .map((c) => text(c, 60))
      .filter(Boolean);
  }
  if (o.custom !== undefined) {
    if (!Array.isArray(o.custom) || o.custom.length > 100) {
      throw bad('"custom" must be a list of at most 100 answers');
    }
    next.custom = o.custom.map((c: Obj, i) => {
      const question = text(c?.question, MAX_LABEL);
      const answer = text(c?.answer, 4000);
      if (!question || !answer) {
        throw bad('every saved answer needs a question and an answer');
      }
      return { id: `a${i + 1}`, question, answer };
    });
  }
  return next;
}

function requireCv() {
  const profile = getProfile();
  if (!profile) {
    throw new ApiError(409, 'profile_missing', 'Upload your master CV first');
  }
  return profile.masterCv;
}

/** The documents sent for a job if recorded, else the latest drafts. */
function latest(jobId: number, kind: StoredDocument['kind']) {
  return listDocuments(jobId).find((d) => d.kind === kind) ?? null;
}

const letterText = (jobId: number | null): string | null => {
  const letter = jobId === null ? null : latest(jobId, 'cover_letter');
  return letter ? plainText(letter.content) : null;
};

const TRACKING =
  /^(utm_.*|gh_src|ref|refid|referrer|source|src|from|trk|trackingid|lever-.*|fbclid|gclid)$/i;

/** A page address without "www.", trailing slash, a final "/apply" or tracking. */
function pageOf(url: string): { page: string; params: string[] } | null {
  try {
    const { hostname, pathname, searchParams } = new URL(url);
    const path = pathname
      .replace(/\/+$/, '')
      .replace(/\/(apply|application)$/, '');
    if (!path) return null;
    return {
      page: `${hostname.replace(/^www\./, '')}${path}`.toLowerCase(),
      params: [...searchParams]
        .filter(([name]) => !TRACKING.test(name))
        .map(([name, value]) => `${name}=${value}`),
    };
  } catch {
    return null;
  }
}

/** Same page, and every part of the saved address that may name the job is there. */
function isPage(saved: string, here: ReturnType<typeof pageOf>): boolean {
  const known = pageOf(saved);
  return (
    known !== null &&
    here !== null &&
    known.page === here.page &&
    known.params.every((p) => here.params.includes(p))
  );
}

/** Jobs the user may be applying to now, and the one whose page `url` is. */
export function jobsForPage(url: string) {
  const here = pageOf(url);
  const jobs = listApplyPages();
  const match = jobs.find((job) => job.urls.some((u) => isPage(u, here)));
  return {
    jobId: match?.id ?? null,
    jobs: jobs
      .filter((job) => job.active || job === match)
      .slice(0, 40)
      .map(({ id, title, company, hasDrafts }) => ({
        id,
        title,
        company,
        hasDrafts,
      })),
  };
}

/** What code alone can place. The fields it cannot are in `open` and `unknown`. */
export function fillForm(
  fields: FormField[],
  job: StoredJob | null,
  filled: FilledField[] = [],
): MatchResult & { reusable: string[] } {
  const result = matchForm(
    fields,
    requireCv(),
    getFormAnswers(),
    letterText(job?.id ?? null),
    job?.location ?? null,
    filled,
  );
  const inBlock = new Set(result.notes.map((n) => n.key));
  const asked = new Set([...result.unknown, ...result.open]);
  return {
    ...result,
    // Answers the panel offers to save once the user has written them.
    reusable: fields
      .filter(
        (f) =>
          asked.has(f.key) &&
          !inBlock.has(f.key) &&
          isReusable(f.label, job?.company ?? null),
      )
      .map((f) => f.key),
  };
}

/** Saves one answer given in a form, replacing an earlier one to the same question. */
export function withAnswer(body: unknown): FormAnswers {
  const o = (body && typeof body === 'object' ? body : {}) as Obj;
  const question = text(o.question, MAX_LABEL);
  if (!isReusable(question, null)) {
    throw bad('that question is not one to save an answer for');
  }
  const others = getFormAnswers().custom.filter(
    (c) => !sameQuestion(c.question, question),
  );
  return parseAnswers({ custom: [...others, { question, answer: o.answer }] });
}

/** Second step: the everyday model reads the fields no rule knows. */
export async function recognizeForm(
  fields: FormField[],
  llm: LLMProvider | null,
): Promise<Recognized> {
  return llm
    ? recognizeFields(llm, fields, getFormAnswers(), requireCv())
    : { fills: [], about: [] };
}

export async function draftForm(
  job: StoredJob,
  questions: OpenQuestion[],
  llm: LLMProvider,
  pageLanguage = '',
): Promise<Record<string, string | null>> {
  if (questions.length === 0) return {};
  return draftAnswers(
    llm,
    requireCv(),
    job,
    letterText(job.id),
    questions,
    pageLanguage,
  );
}

type ToPdf = (html: string) => Promise<Uint8Array>;

/** One saved CV or cover letter as a PDF. */
export async function documentFile(
  job: StoredJob,
  document: StoredDocument,
  toPdf: ToPdf,
) {
  const label = document.kind === 'resume' ? 'CV' : 'Cover letter';
  const name = fileName(label, requireCv().identity.name, job);
  const pdf = await toPdf(documentHtml(document.content, name));
  return {
    documentId: document.id,
    name,
    base64: Buffer.from(pdf).toString('base64'),
  };
}

/** The latest CV and cover letter of a job as PDFs. */
export async function applicationFiles(job: StoredJob, toPdf: ToPdf) {
  const make = async (kind: 'resume' | 'cover_letter') => {
    const document = latest(job.id, kind);
    return document ? documentFile(job, document, toPdf) : null;
  };
  return {
    resume: await make('resume'),
    coverLetter: await make('cover_letter'),
  };
}
