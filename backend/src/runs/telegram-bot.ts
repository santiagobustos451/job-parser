// Listens to the buttons of the digest: prepare, review and log applications.
// Only buttons are read, and only from the saved chat; text messages are never acted on.
import { getApplication, updateApplication } from '../db/repos/applications.ts';
import { listDocuments } from '../db/repos/documents.ts';
import { getJob, getJobStatus, setJobStatus } from '../db/repos/jobs.ts';
import { getProfile } from '../db/repos/profile.ts';
import {
  getDraftQueue,
  getSettings,
  setDraftQueue,
} from '../db/repos/settings.ts';
import type { DraftQueue } from '../db/repos/settings.ts';
import { listTargets } from '../db/repos/targets.ts';
import { applyLabel } from '../domain/apply.ts';
import { jobButtons } from '../domain/digest.ts';
import { documentHtml, fileName } from '../domain/document-html.ts';
import type { DraftLanguage } from '../domain/prompts/application.ts';
import type { StoredJob } from '../jobs/types.ts';
import type { LLMProvider } from '../llm/provider.ts';
import { tryGetLLM } from '../llm/slots.ts';
import {
  answerButton,
  deleteMessage,
  editButtons,
  editText,
  escapeHtml,
  getUpdates,
  isWebUrl,
  sendFile,
  sendPinned,
  sendTelegram,
} from '../notify/telegram.ts';
import type {
  Button,
  ButtonPress,
  Keyboard,
  TelegramTarget,
} from '../notify/telegram.ts';
import { draftDocument } from './draft-document.ts';

export type BotDeps = {
  fetchImpl: typeof fetch;
  toPdf: (html: string) => Promise<Uint8Array>;
  llm: () => LLMProvider | null;
};

const LANGUAGES: Record<string, DraftLanguage | undefined> = {
  auto: undefined,
  es: 'es',
  en: 'en',
};
/** Telegram's limit for the data behind a button, in bytes. */
const MAX_DATA = 64;

/** Waiting jobs named in the queue message; the rest are counted. */
const MAX_LISTED = 15;

/** One at a time: the writing model may be a small local one. */
let queue: Promise<void> = Promise.resolve();
/** Changes to the queue message, in order. */
let status: Promise<void> = Promise.resolve();
/** True once this process picked up what an earlier one left. */
let resumed = false;

/** Resolves when everything asked for so far is prepared. For tests. */
export const whenPrepared = (): Promise<void> => queue.then(() => status);

/** What the buttons under the drafts are about. Their data carries it, so they work after a restart. */
type Review = {
  jobId: number;
  resumeId: number;
  letterId: number;
  language: string;
  focus: string;
};

/** The button data for a review; without the focus when it would not fit. */
function reviewData(action: string, r: Review): string {
  const data = (focus: string) =>
    [action, r.jobId, r.resumeId, r.letterId, r.language, focus].join(':');
  return Buffer.byteLength(data(r.focus)) <= MAX_DATA
    ? data(r.focus)
    : data('auto');
}

function reviewKeyboard(r: Review): Keyboard {
  return [
    [{ text: 'Approve', data: reviewData('a', r) }],
    [
      { text: 'Redo', data: reviewData('r', r) },
      { text: 'Change…', data: reviewData('c', r) },
    ],
  ];
}

/** Language and focus choices; picking one writes the drafts again. */
function changeKeyboard(r: Review): Keyboard {
  const choice = (label: string, change: Partial<Review>): Button => {
    const next = { ...r, ...change };
    const on = next.language === r.language && next.focus === r.focus;
    return { text: on ? `✓ ${label}` : label, data: reviewData('r', next) };
  };
  return [
    [
      choice('In Spanish', { language: 'es' }),
      choice('In English', { language: 'en' }),
    ],
    ...listTargets()
      .filter((t) => t.enabled)
      .map((t) => [choice(`Focus: ${t.name}`, { focus: t.id })]),
    [{ text: '‹ Back', data: reviewData('v', r) }],
  ];
}

async function prepare(
  target: TelegramTarget,
  job: StoredJob,
  language: string,
  focus: string,
  deps: BotDeps,
): Promise<void> {
  const profile = getProfile();
  const llm = deps.llm();
  if (!profile) throw new Error('no CV is loaded. Add it in the app');
  if (!llm) {
    throw new Error('no writing model is set. Add one in Settings');
  }
  const { masterCv } = profile;
  const options = {
    layout: 'markdown' as const,
    language: LANGUAGES[language],
    focus: listTargets().find((t) => t.id === focus)?.name,
  };
  const resume = await draftDocument(masterCv, job, 'resume', llm, options);
  const letter = await draftDocument(
    masterCv,
    job,
    'cover_letter',
    llm,
    options,
  );

  // Both PDFs are made before anything is sent, so a failure leaves no half set.
  const person = masterCv.identity.name;
  const files: { name: string; pdf: Uint8Array }[] = [];
  for (const { document, label } of [
    { document: resume, label: 'CV' },
    { document: letter, label: 'Cover letter' },
  ]) {
    const name = fileName(label, person, job);
    files.push({
      name,
      pdf: await deps.toPdf(documentHtml(document.content, name)),
    });
  }
  for (const { name, pdf } of files) {
    await sendFile(target, name, pdf, deps.fetchImpl);
  }

  const how = applyLabel(job.apply);
  const text = [
    `<b>${escapeHtml(job.title)}</b>${job.company ? ` — ${escapeHtml(job.company)}` : ''}`,
    how ? `Apply ${escapeHtml(how)}.` : null,
    'Read both files before approving: the model can overstate your experience.',
  ]
    .filter(Boolean)
    .join('\n');
  await sendTelegram(
    target,
    [
      {
        text,
        keyboard: reviewKeyboard({
          jobId: job.id,
          resumeId: resume.id,
          letterId: letter.id,
          language,
          focus,
        }),
      },
    ],
    deps.fetchImpl,
  );
}

/** The pinned message: what is being written and what waits its turn. */
export function queueText(items: DraftQueue['items']): string {
  const name = ({ jobId }: DraftQueue['items'][number]) => {
    const job = getJob(jobId);
    if (!job) return 'a job that is no longer saved';
    return `${escapeHtml(job.title)}${job.company ? ` — ${escapeHtml(job.company)}` : ''}`;
  };
  const [now, ...waiting] = items;
  const shown = waiting.slice(0, MAX_LISTED);
  return [
    '✍️ <b>Writing CV and cover letter</b>',
    now ? name(now) : '',
    ...(waiting.length > 0
      ? [
          '',
          `<b>Waiting (${waiting.length})</b>`,
          ...shown.map((item, i) => `${i + 1}. ${name(item)}`),
        ]
      : []),
    ...(waiting.length > shown.length
      ? [`…and ${waiting.length - shown.length} more`]
      : []),
  ].join('\n');
}

/** Brings the pinned message up to date. A failure here never stops the writing. */
function showQueue(target: TelegramTarget, deps: BotDeps): void {
  status = status
    .then(async () => {
      const { items, messageId } = getDraftQueue();
      if (items.length === 0) {
        if (messageId === null) return;
        setDraftQueue({ ...getDraftQueue(), messageId: null });
        await deleteMessage(target, messageId, deps.fetchImpl).catch(() =>
          // Telegram keeps messages older than two days.
          editText(
            target,
            messageId,
            'Nothing is being written.',
            deps.fetchImpl,
          ),
        );
        return;
      }
      const text = queueText(items);
      if (messageId !== null) {
        try {
          await editText(target, messageId, text, deps.fetchImpl);
          return;
        } catch (error) {
          const message = error instanceof Error ? error.message : '';
          if (/not modified/.test(message)) return;
          // Deleted by the user, most likely: send a new one.
          if (!/not found|can't be edited/.test(message)) throw error;
        }
      }
      const sent = await sendPinned(target, text, deps.fetchImpl);
      setDraftQueue({ ...getDraftQueue(), messageId: sent });
    })
    .catch((error) =>
      console.error(
        'Telegram queue message:',
        error instanceof Error ? error.message : error,
      ),
    );
}

/** Writes one saved item when its turn comes, then takes it off the list. */
function runItem(
  target: TelegramTarget,
  item: DraftQueue['items'][number],
  deps: BotDeps,
): void {
  const job = getJob(item.jobId);
  queue = queue
    .then(async () => {
      if (!job) return;
      await prepare(target, job, item.language, item.focus, deps);
    })
    .catch((error) => {
      console.error(
        'Telegram: could not prepare an application:',
        error instanceof Error ? error.message : error,
      );
      return sendTelegram(
        target,
        [
          `Could not prepare <b>${escapeHtml(job?.title ?? '')}</b>: ${escapeHtml(error instanceof Error ? error.message : String(error))}`,
        ],
        deps.fetchImpl,
      );
    })
    .catch((error) => console.error('Telegram bot:', error))
    .then(() => {
      const saved = getDraftQueue();
      setDraftQueue({
        ...saved,
        items: saved.items.filter((i) => i.jobId !== item.jobId),
      });
      showQueue(target, deps);
    });
}

function queuePreparation(
  target: TelegramTarget,
  job: StoredJob,
  language: string,
  focus: string,
  deps: BotDeps,
): string {
  const saved = getDraftQueue();
  const place = saved.items.findIndex((i) => i.jobId === job.id);
  if (place === 0) return 'Already writing that one';
  if (place > 0) return `Already waiting, ${place} before it`;
  const item = { jobId: job.id, language, focus };
  setDraftQueue({ ...saved, items: [...saved.items, item] });
  runItem(target, item, deps);
  showQueue(target, deps);
  return saved.items.length === 0
    ? 'Writing your CV and cover letter. This takes a few minutes'
    : `Added to the queue, ${saved.items.length} before it`;
}

/** Continues what was still waiting when the app closed. */
export function resumeQueue(target: TelegramTarget, deps: BotDeps): void {
  const { items, messageId } = getDraftQueue();
  if (items.length === 0 && messageId === null) return;
  for (const item of items) runItem(target, item, deps);
  showQueue(target, deps);
}

/** True when both documents are saved drafts of this job. */
function ownDrafts({ jobId, resumeId, letterId }: Review): boolean {
  const documents = listDocuments(jobId);
  return (
    documents.some((d) => d.id === resumeId && d.kind === 'resume') &&
    documents.some((d) => d.id === letterId && d.kind === 'cover_letter')
  );
}

/** Acts on one button press. Returns the short notice shown to the user. */
async function act(
  press: ButtonPress,
  target: TelegramTarget,
  deps: BotDeps,
): Promise<string> {
  const [action, id, resumeId, letterId, language = 'auto', focus = 'auto'] =
    press.data.split(':');
  const job = getJob(Number(id));
  if (!job) return 'That job is no longer saved';
  const status = getJobStatus(job.id);
  const review: Review = {
    jobId: job.id,
    resumeId: Number(resumeId),
    letterId: Number(letterId),
    language,
    focus,
  };
  const showButtons = (keyboard: Keyboard) =>
    editButtons(target, press.messageId, keyboard, deps.fetchImpl);

  switch (action) {
    case 'p':
      return queuePreparation(target, job, 'auto', 'auto', deps);
    case 'r':
      return queuePreparation(target, job, language, focus, deps);
    case 'c':
      await showButtons(changeKeyboard(review));
      return '';
    case 'v':
      await showButtons(reviewKeyboard(review));
      return '';
    case 's':
    case 'u': {
      const skip = action === 's';
      if (status.status === 'applied') return 'You already applied to this one';
      setJobStatus(job.id, { ...status, status: skip ? 'skipped' : 'new' });
      await showButtons(jobButtons(job, skip));
      return skip ? 'Skipped' : 'Back in your matches';
    }
    case 'a': {
      if (!ownDrafts(review)) {
        return 'Those drafts are no longer saved';
      }
      const rows: Keyboard = [
        [{ text: 'I sent it', data: reviewData('d', review) }],
      ];
      if (isWebUrl(job.apply.url)) {
        rows.unshift([{ text: 'Open where to apply', url: job.apply.url }]);
      }
      await showButtons(rows);
      return job.apply.method === 'email'
        ? `Approved. Email both files to ${job.apply.email}, then tap "I sent it"`
        : 'Approved. Apply with both files, then tap "I sent it"';
    }
    case 'd': {
      if (!ownDrafts(review)) {
        return 'Those drafts are no longer saved';
      }
      setJobStatus(job.id, { ...status, status: 'applied' });
      const entry = getApplication(job.id);
      if (!entry) throw new Error('The application could not be logged');
      updateApplication(job.id, {
        ...entry,
        resumeDocumentId: review.resumeId,
        coverLetterDocumentId: review.letterId,
      });
      await showButtons(
        isWebUrl(job.url) ? [[{ text: 'Applied ✓', url: job.url }]] : [],
      );
      return 'Logged in Applications';
    }
    default:
      return 'That button is from an older version';
  }
}

export async function handlePress(
  press: ButtonPress,
  target: TelegramTarget,
  deps: BotDeps,
): Promise<void> {
  // Anyone can find a bot; only the saved private chat may use it.
  if (press.chatId !== target.chatId || press.fromId !== target.chatId) return;
  let notice: string;
  try {
    notice = await act(press, target, deps);
    if (notice) console.log(`Telegram: ${notice}`);
  } catch (error) {
    notice = error instanceof Error ? error.message : String(error);
    console.error(`Telegram: ${notice}`);
  }
  // A press made while the app was off is too old to answer, but it still counts.
  await answerButton(target.token, press.id, notice, deps.fetchImpl).catch(
    () => undefined,
  );
}

const RETRY_MS = 30_000;
const IDLE_MS = 10_000;

let botDeps: BotDeps | null = null;
let stopPolling: AbortController | null = null;
let loop: Promise<void> | null = null;
let lastChat: { chatId: string; name: string } | null = null;

const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener('abort', done);
  });

async function poll(signal: AbortSignal, deps: BotDeps): Promise<void> {
  let offset = 0;
  let lastError = '';
  while (!signal.aborted) {
    const { telegramToken: token, telegramChatId: chatId } =
      getSettings().notify;
    if (!token || !chatId) {
      await pause(IDLE_MS, signal);
      continue;
    }
    if (!resumed) {
      resumed = true;
      resumeQueue({ token, chatId }, deps);
    }
    try {
      const updates = await getUpdates(token, offset, signal, deps.fetchImpl);
      lastError = '';
      for (const update of updates) {
        offset = update.id + 1;
        if (update.chat) lastChat = update.chat;
        if (update.press) {
          await handlePress(update.press, { token, chatId }, deps);
        }
      }
    } catch (error) {
      if (signal.aborted) return;
      const message = error instanceof Error ? error.message : String(error);
      // Once per problem: a PC that is offline overnight should not fill the log.
      if (message !== lastError) console.error('Telegram bot:', message);
      lastError = message;
      await pause(RETRY_MS, signal);
    }
  }
}

/** Starts listening. Waits quietly until Telegram is set up in Settings. */
export function startBot(
  deps: Partial<BotDeps> & Pick<BotDeps, 'toPdf'>,
): void {
  botDeps = { fetchImpl: fetch, llm: () => tryGetLLM('strong'), ...deps };
  stopPolling = new AbortController();
  loop = poll(stopPolling.signal, botDeps);
}

export async function stopBot(): Promise<void> {
  stopPolling?.abort();
  await loop;
  botDeps = null;
}

/**
 * Runs `fn` with the listener stopped: Telegram allows one reader of a bot's
 * updates at a time. Passes the last chat the listener saw.
 */
export async function withBotPaused<T>(
  fn: (lastChat: { chatId: string; name: string } | null) => Promise<T>,
): Promise<T> {
  const deps = botDeps;
  await stopBot();
  try {
    return await fn(lastChat);
  } finally {
    if (deps) startBot(deps);
  }
}
