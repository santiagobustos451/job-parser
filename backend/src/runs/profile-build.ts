// The profile builder: reads what the user adds (text, a PDF, a picture, a link)
// and asks the writing model (the everyday one when none is set) for the next draft. When the person
// says what job they want, the everyday model drafts a target for it. Nothing here is saved.
import { ApiError } from '../api/errors.ts';
import { readRenderedPage } from '../browser/session.ts';
import { getSettings, setModelImages } from '../db/repos/settings.ts';
import { listTargets } from '../db/repos/targets.ts';
import { docxText } from '../documents/docx.ts';
import { pdfText } from '../documents/pdf.ts';
import { buildProfile, normalizeProfile } from '../domain/cv/build.ts';
import type { BuildResult, ChatTurn, Material } from '../domain/cv/build.ts';
import {
  emptyContacts,
  mergeContacts,
  redactContacts,
} from '../domain/cv/redact.ts';
import { cvSkills } from '../domain/cv/summary.ts';
import { draftTarget } from '../domain/target-draft.ts';
import type { TargetDraft } from '../domain/target-draft.ts';
import { reviseTarget } from '../domain/target-revise.ts';
import type { EditableTarget, TargetChange } from '../domain/target-revise.ts';
import { normalizeText } from '../domain/text.ts';
import { MIN_PAGE_TEXT, pageText } from '../domain/posting.ts';
import type { LLMProvider } from '../llm/provider.ts';
import { providerFor } from '../llm/slots.ts';
import { fetchPage } from './add-job.ts';

type Obj = Record<string, unknown>;

const MAX_TEXT = 60_000;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PDF_BYTES = 8 * 1024 * 1024;
const MAX_MATERIALS = 12;
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
/** A PDF with less text than this per file is pictures of pages. */
const MIN_PDF_TEXT = 80;

const bad = (message: string) => new ApiError(400, 'invalid_material', message);

function asObject(value: unknown): Obj {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ApiError(400, 'invalid_body', 'Body must be a JSON object');
  }
  return value as Obj;
}

const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

function bytes(value: unknown, max: number, what: string): Uint8Array {
  if (typeof value !== 'string' || !/^[A-Za-z0-9+/=\s]+$/.test(value)) {
    throw bad(`"base64" must hold the ${what}`);
  }
  const data = Buffer.from(value, 'base64');
  if (data.length === 0) throw bad(`The ${what} is empty`);
  if (data.length > max) {
    throw bad(
      `The ${what} is too large (over ${Math.round(max / 1024 / 1024)} MB)`,
    );
  }
  return new Uint8Array(data);
}

export type ReadMaterial = Material & { chars: number; problem: string | null };

/** How pages and PDFs are read; replaced in tests. */
export type MaterialReaders = {
  fetchPage: typeof fetchPage;
  renderPage: typeof readRenderedPage;
  pdfText: typeof pdfText;
};

const READERS: MaterialReaders = {
  fetchPage,
  renderPage: readRenderedPage,
  pdfText,
};

async function readLink(
  url: string,
  readers: MaterialReaders,
): Promise<{ text: string; problem: string | null }> {
  const ways = [
    () => readers.fetchPage(url),
    () =>
      readers.renderPage(
        url,
        (html) => pageText(html).length >= MIN_PAGE_TEXT * 2,
      ),
  ];
  for (const open of ways) {
    try {
      const page = pageText((await open()).html);
      if (page.length >= MIN_PAGE_TEXT) return { text: page, problem: null };
    } catch {
      // The next way may work.
    }
  }
  return {
    text: '',
    problem:
      'The app could not read this page. Some sites block automatic reading or ask you to sign in. Open it, copy its text and paste it here.',
  };
}

/** Reads one thing the user added. No model is called and nothing is saved. */
export async function readMaterial(
  body: unknown,
  readers: MaterialReaders = READERS,
): Promise<ReadMaterial> {
  const o = asObject(body);
  const kind = o.kind;
  const name = text(o.name, 200);
  const done = (
    material: Material,
    problem: string | null = null,
  ): ReadMaterial => ({
    ...material,
    chars: material.text.length,
    problem,
  });

  if (kind === 'text') {
    const pasted = text(o.text, MAX_TEXT);
    if (!pasted) throw bad('"text" is empty');
    return done({ kind, name: name || 'Pasted text', text: pasted });
  }
  if (kind === 'pdf') {
    let read: string;
    try {
      read = await readers.pdfText(bytes(o.base64, MAX_PDF_BYTES, 'PDF file'));
    } catch (error) {
      if (error instanceof ApiError) throw error;
      return done(
        { kind, name: name || 'PDF', text: '' },
        'This file could not be read as a PDF. It may be damaged or protected with a password.',
      );
    }
    return done(
      { kind, name: name || 'PDF', text: read.slice(0, MAX_TEXT) },
      read.length < MIN_PDF_TEXT
        ? 'This PDF has no text to read: it looks like a scan. Add its pages as pictures instead, or paste the text.'
        : null,
    );
  }
  if (kind === 'docx') {
    // Kept as text: once read, a Word file is no different from pasted text.
    let read: string;
    try {
      read = docxText(bytes(o.base64, MAX_PDF_BYTES, 'Word file'));
    } catch (error) {
      if (error instanceof ApiError) throw error;
      return done(
        { kind: 'text', name: name || 'Word file', text: '' },
        'This file could not be read as a Word document (.docx). Save it as PDF and add that instead.',
      );
    }
    return done(
      {
        kind: 'text',
        name: name || 'Word file',
        text: read.slice(0, MAX_TEXT),
      },
      read.length < MIN_PDF_TEXT
        ? 'This Word file has almost no text in it.'
        : null,
    );
  }
  if (kind === 'image') {
    const type = text(o.type, 40).toLowerCase();
    if (!IMAGE_TYPES.includes(type)) {
      throw bad('Pictures must be PNG, JPEG, WebP or GIF');
    }
    const data = bytes(o.base64, MAX_IMAGE_BYTES, 'picture');
    return done({
      kind,
      name: name || 'Picture',
      text: '',
      image: `data:${type};base64,${Buffer.from(data).toString('base64')}`,
    });
  }
  if (kind === 'link') {
    const given = text(o.url, 3000);
    let url: URL;
    try {
      url = new URL(/^[a-z]+:/i.test(given) ? given : `https://${given}`);
    } catch {
      throw bad('That is not a link');
    }
    if (!/^https?:$/.test(url.protocol) || !url.hostname.includes('.')) {
      throw bad('That is not a link to a web page');
    }
    const page = await readLink(url.href, readers);
    return done(
      { kind, name: name || url.hostname, text: page.text.slice(0, MAX_TEXT) },
      page.problem,
    );
  }
  throw bad('"kind" must be text, pdf, docx, image or link');
}

function parseMaterials(value: unknown): Material[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_MATERIALS) {
    throw bad(`"materials" must be a list of at most ${MAX_MATERIALS}`);
  }
  return value.map((item) => {
    const o = asObject(item);
    const kind = o.kind;
    if (
      kind !== 'text' &&
      kind !== 'pdf' &&
      kind !== 'link' &&
      kind !== 'image'
    ) {
      throw bad('"kind" must be text, pdf, image or link');
    }
    const image = typeof o.image === 'string' ? o.image : '';
    if (
      image &&
      (!new RegExp(`^data:(${IMAGE_TYPES.join('|')});base64,`).test(image) ||
        image.length > MAX_IMAGE_BYTES * 1.4)
    ) {
      throw bad('A picture is not in a format the app accepts');
    }
    return {
      kind,
      name: text(o.name, 200) || kind,
      text: text(o.text, MAX_TEXT),
      ...(image ? { image } : {}),
    };
  });
}

function parseTurns(value: unknown): ChatTurn[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw bad('"messages" must be a list');
  return value.map((item) => {
    const o = asObject(item);
    if (o.role !== 'user' && o.role !== 'assistant') {
      throw bad('"role" must be user or assistant');
    }
    return { role: o.role, content: text(o.content, 4000) };
  });
}

/** A change to a saved target the chat worked out. Not saved: the page applies it on the person's word. */
export type TargetEdit = {
  id: string;
  name: string;
  /** What the person asked for, as the model put it. */
  instruction: string;
  target: EditableTarget;
  changes: TargetChange[];
};

export type TurnResult = Omit<BuildResult, 'jobsWanted' | 'targetChanges'> & {
  /** Changes to saved targets the person asked for. Not saved. */
  targetEdits: TargetEdit[];
  /** Target drafts for the jobs the person said they want. Not saved. */
  targets: (TargetDraft & { description: string })[];
  /** Why a target could not be drafted, in words; the profile draft still stands. */
  targetsProblem: string | null;
};

/**
 * The first draft through a chat the person runs themselves (ChatGPT, Claude...), for anyone without a
 * model in the app: the same request the builder sends, as one prompt to copy. Pictures cannot go in a
 * copied prompt. Contacts are kept out of it as they are from the app's model; the page keeps them and
 * sends them back with the answer.
 */
export async function firstDraftPrompt(
  body: unknown,
): Promise<{ prompt: string; contacts: BuildResult['contacts'] }> {
  const o = asObject(body);
  const materials = parseMaterials(o.materials).filter((m) => !m.image);
  if (materials.length === 0) {
    throw bad('Add an old CV, a link or some notes first');
  }
  const contacts = emptyContacts();
  const share = getSettings().privacy.shareContactDetails;
  // Taken out here too, so the page gets them back to fill in after the answer is pasted.
  if (!share) {
    for (const m of materials) m.text = redactContacts(m.text, contacts);
  }
  let prompt = '';
  const capture: LLMProvider = {
    model: 'copied prompt',
    label: 'copied prompt',
    async complete(messages) {
      prompt = messages
        .map((m) => (typeof m.content === 'string' ? m.content : ''))
        .join('\n\n');
      throw new PromptCaptured();
    },
  };
  try {
    await buildProfile(capture, {
      draft: null,
      materials,
      messages: [],
      contacts,
      shareContacts: share,
    });
  } catch (error) {
    if (!(error instanceof PromptCaptured)) throw error;
  }
  return { prompt, contacts };
}

/** The answer the person pasted from that chat, read as the builder reads its model's. Saves nothing. */
export async function readFirstDraft(body: unknown): Promise<TurnResult> {
  const o = asObject(body);
  const answer = typeof o.answer === 'string' ? o.answer : '';
  if (answer.trim().length < 20)
    throw bad('Paste the whole answer from the chat');
  const contacts = emptyContacts();
  mergeContacts(contacts, asObject(o.contacts ?? {}));
  const pasted: LLMProvider = {
    model: 'pasted answer',
    label: 'pasted answer',
    complete: async () => ({ content: answer, finishReason: 'stop' }),
  };
  let result: BuildResult;
  try {
    result = await buildProfile(pasted, {
      draft: null,
      materials: [],
      messages: [],
      contacts,
      shareContacts: getSettings().privacy.shareContactDetails,
    });
  } catch {
    throw bad(
      'That answer has no profile in it. Copy the whole answer, including the part between { and }.',
    );
  }
  const { jobsWanted: _wanted, targetChanges: _changes, ...turn } = result;
  const settings = getSettings();
  if (!turn.draft.identity.location && settings.search.city) {
    turn.draft.identity.location = `${settings.search.city}, ${settings.search.country}`;
  }
  return { ...turn, targetEdits: [], targets: [], targetsProblem: null };
}

class PromptCaptured extends Error {}

/** One turn of the builder: the draft so far, anything new, and the conversation. */
export async function buildTurn(
  body: unknown,
  provide: typeof providerFor = providerFor,
): Promise<TurnResult> {
  const o = asObject(body);
  const materials = parseMaterials(o.materials);
  const messages = parseTurns(o.messages);
  if (materials.length === 0 && messages.at(-1)?.role !== 'user') {
    throw bad('Add something to read, or write a message');
  }
  const settings = getSettings();
  // The conversation is writing work: the writing model does it when there is one.
  const model = settings.llmStrong ?? settings.llmCheap;
  if (!model) {
    throw new ApiError(
      409,
      'llm_not_configured',
      'No model is set. Add one in settings first.',
    );
  }
  const share = settings.privacy.shareContactDetails;
  const pictures = materials.some((m) => m.image);
  if (pictures && !share) {
    throw new ApiError(
      409,
      'pictures_not_private',
      'Pictures cannot be checked for contact details, so they are not sent while contact details are kept from the model. Paste the text instead, or allow it under Privacy in settings.',
    );
  }
  if (pictures && model.images === false) {
    throw new ApiError(
      409,
      'model_without_images',
      `${model.label} cannot read pictures. Paste the text instead, or choose another model in settings.`,
    );
  }
  const contacts = emptyContacts();
  mergeContacts(contacts, asObject(o.contacts ?? {}));

  const llm: LLMProvider = provide(model);
  const saved = listTargets();
  console.log(
    `Profile builder: ${materials.length} new item${materials.length === 1 ? '' : 's'}, asking ${model.label}`,
  );
  try {
    const result = await buildProfile(llm, {
      draft: o.draft ? normalizeProfile(o.draft) : null,
      materials,
      messages,
      contacts,
      shareContacts: share,
      targets: saved.map((target) => target.name),
    });
    if (pictures && model.images !== true) setModelImages(model.id, true);
    const { jobsWanted, targetChanges, ...turn } = result;
    // The city from the first setup step, when the material did not say where the person lives.
    if (!turn.draft.identity.location && settings.search.city) {
      turn.draft.identity.location = `${settings.search.city}, ${settings.search.country}`;
    }
    // Targets are drafted the same way as on the Target jobs page.
    const targets: TurnResult['targets'] = [];
    let targetsProblem: string | null = null;
    const drafter = provide(settings.llmCheap ?? model);
    for (const description of jobsWanted) {
      console.log('Profile builder: drafting a target for a job you described');
      try {
        targets.push({
          ...(await draftTarget(drafter, description, cvSkills(turn.draft))),
          description,
        });
      } catch (error) {
        targetsProblem =
          error instanceof Error ? error.message : 'LLM request failed';
      }
    }
    // Changes are worked out the same way as "Ask for a change" on the Target jobs page.
    const targetEdits: TargetEdit[] = [];
    for (const request of targetChanges) {
      const wanted = normalizeText(request.target).trim();
      const target = saved.find(
        (t) =>
          normalizeText(t.name).trim() === wanted || t.id === request.target,
      );
      if (!target) continue;
      console.log(`Profile builder: working out a change to "${target.name}"`);
      try {
        const editable: EditableTarget = {
          name: target.name,
          searchTerms: target.searchTerms,
          preferredKeywords: target.preferredKeywords,
          excludedTitleKeywords: target.excludedTitleKeywords,
          queries: target.queries,
          queriesEs: target.queriesEs,
        };
        const revised = await reviseTarget(
          drafter,
          editable,
          request.change,
          cvSkills(turn.draft),
        );
        targetEdits.push({
          id: target.id,
          name: target.name,
          instruction: request.change,
          ...revised,
        });
      } catch (error) {
        targetsProblem =
          error instanceof Error ? error.message : 'LLM request failed';
      }
    }
    return { ...turn, targets, targetEdits, targetsProblem };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'LLM request failed';
    // A model that takes no pictures refuses the request itself.
    if (
      pictures &&
      model.images === null &&
      /\((400|404|415|422)\)/.test(message)
    ) {
      setModelImages(model.id, false);
      throw new ApiError(
        409,
        'model_without_images',
        `${model.label} could not read the pictures. Paste the text instead, or choose another model in settings.`,
      );
    }
    throw new ApiError(502, 'llm_failed', message);
  }
}
