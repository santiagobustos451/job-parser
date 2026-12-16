import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { before, beforeEach, test } from 'node:test';
import { fakeJob, fakeTarget } from '../fixtures.ts';
import type { LLMProvider } from '../llm/provider.ts';
import type { ButtonPress } from '../notify/telegram.ts';

process.env.JOB_PARSER_DB = join(
  mkdtempSync(join(tmpdir(), 'jp-bot-')),
  'test.db',
);

// Imported after the DB path is set.
const { runMigrations } = await import('../db/migrate.ts');
const { DB_PATH } = await import('../db/client.ts');
const { insertJob, linkJobTarget, getJobStatus } =
  await import('../db/repos/jobs.ts');
const { createTarget } = await import('../db/repos/targets.ts');
const { saveProfile } = await import('../db/repos/profile.ts');
const { getDraftQueue, getSettings, setDraftQueue, setNotifySettings } =
  await import('../db/repos/settings.ts');
const { listApplications, getApplication } =
  await import('../db/repos/applications.ts');
const { listDocuments } = await import('../db/repos/documents.ts');
const { documentHtml } = await import('../domain/document-html.ts');
const { handlePress, resumeQueue, startBot, stopBot, whenPrepared } =
  await import('./telegram-bot.ts');

const chat = { token: 'TOKEN', chatId: '42' };
type Call = { method: string; body: any };
let calls: Call[] = [];
let prompts: string[] = [];
let jobId = 0;
let nextMessage = 100;
/** Methods Telegram refuses, with its reason. */
const refuse = new Map<string, string>();

const fetchImpl = (async (url: string, init: { body: string | FormData }) => {
  const body =
    init.body instanceof FormData
      ? Object.fromEntries(init.body.entries())
      : JSON.parse(init.body);
  calls.push({ method: url.split('/').at(-1)!, body });
  const method = calls.at(-1)!.method;
  if (refuse.has(method)) {
    return new Response(
      JSON.stringify({ ok: false, description: refuse.get(method) }),
      { status: 400 },
    );
  }
  const result =
    method === 'sendMessage' ? { message_id: nextMessage++ } : true;
  return new Response(JSON.stringify({ ok: true, result }));
}) as unknown as typeof fetch;

const llm = {
  label: 'fake',
  complete: async (messages: { content: string }[]) => {
    prompts.push(messages[0]!.content);
    return { content: '# Ana Example\n\nText' };
  },
} as unknown as LLMProvider;

const deps = {
  fetchImpl,
  llm: () => llm as LLMProvider | null,
  toPdf: async (html: string) => new TextEncoder().encode(html),
};

const press = (
  data: string,
  overrides: Partial<ButtonPress> = {},
): ButtonPress => ({
  id: 'q1',
  fromId: '42',
  chatId: '42',
  messageId: 7,
  data,
  ...overrides,
});
const of = (method: string) => calls.filter((c) => c.method === method);
/** Messages other than the pinned queue. */
const replies = () =>
  of('sendMessage').filter((c) => !c.body.text.startsWith('✍️'));
const notice = () => of('answerCallbackQuery').at(-1)?.body.text as string;

before(async () => {
  await runMigrations(DB_PATH);
  const { id: _id, createdAt: _c, updatedAt: _u, ...input } = fakeTarget();
  createTarget('t1', input);
  saveProfile({
    identity: {
      name: 'Ana Example',
      location: 'Testville',
      headline: 'Developer',
      email: 'ana@example.com',
      phone: '000',
    },
    experience: [],
    education: [],
    skills: [],
    languages: [],
  });
  jobId = insertJob(fakeJob({ company: 'Globex / "X"' })).jobId;
  linkJobTarget(jobId, 't1');
});

beforeEach(() => {
  calls = [];
  prompts = [];
  refuse.clear();
});

test('bot: ignores everyone but the saved chat', async () => {
  for (const stranger of [{ fromId: '9' }, { chatId: '9' }]) {
    await handlePress(press(`s:${jobId}`, stranger), chat, deps);
  }
  assert.equal(calls.length, 0);
  assert.equal(getJobStatus(jobId).status, 'new');
});

test('bot: prepare writes both files once, then approve and sent log them', async () => {
  await handlePress(press(`p:${jobId}`), chat, deps);
  await handlePress(press(`p:${jobId}`), chat, deps);
  assert.equal(notice(), 'Already writing that one');
  await whenPrepared();

  const files = of('sendDocument').map((c) => c.body.document as File);
  assert.deepEqual(
    files.map((f) => f.name),
    [
      'CV - Ana Example - Globex X.pdf',
      'Cover letter - Ana Example - Globex X.pdf',
    ],
  );
  const markup = replies()[0]!.body.reply_markup.inline_keyboard;
  const approve = markup[0][0].callback_data as string;
  const documents = listDocuments(jobId);
  assert.equal(documents.length, 2);
  // Nothing is logged until the user says it was sent.
  assert.equal(listApplications().length, 0);

  await handlePress(press(approve), chat, deps);
  const rows = of('editMessageReplyMarkup').at(-1)!.body.reply_markup
    .inline_keyboard;
  assert.equal(rows[0][0].url, 'https://example.com/1');
  assert.equal(listApplications().length, 0);

  await handlePress(press(rows[1][0].callback_data), chat, deps);
  assert.equal(getJobStatus(jobId).status, 'applied');
  const entry = getApplication(jobId)!;
  assert.deepEqual(
    [entry.resumeDocumentId, entry.coverLetterDocumentId],
    [...documents].reverse().map((d) => d.id),
  );

  await handlePress(press(`s:${jobId}`), chat, deps);
  assert.equal(getJobStatus(jobId).status, 'applied');
  // Drafts that are not this job's cannot be logged.
  await handlePress(press(`d:${jobId}:998:999`), chat, deps);
  assert.match(notice(), /no longer saved/);
});

test('bot: redo uses the chosen language and focus', async () => {
  await handlePress(press(`r:${jobId}:1:2:es:t1`), chat, deps);
  await whenPrepared();
  assert.equal(prompts.length, 2);
  for (const prompt of prompts) {
    assert.match(prompt, /Write in Spanish/);
    assert.ok(prompt.includes(fakeTarget().name));
  }
  // "Change" opens the choices with the current ones ticked; "Back" returns.
  const markup = replies()[0]!.body.reply_markup.inline_keyboard;
  await handlePress(press(markup[1][1].callback_data), chat, deps);
  const shown = () =>
    of('editMessageReplyMarkup').at(-1)!.body.reply_markup.inline_keyboard;
  assert.deepEqual(
    shown()[0].map((b: { text: string }) => b.text),
    ['✓ In Spanish', 'In English'],
  );
  await handlePress(press(shown().at(-1)[0].callback_data), chat, deps);
  assert.deepEqual(shown(), markup);
});

test('bot: a missing model is reported and the job can be tried again', async () => {
  const none = { ...deps, llm: () => null };
  await handlePress(press(`p:${jobId}`), chat, none);
  await whenPrepared();
  assert.match(replies()[0]!.body.text, /no writing model is set/);
  await handlePress(press(`p:${jobId}`), chat, none);
  assert.match(notice(), /^Writing/);
  await whenPrepared();
});

test('bot: one pinned message shows the queue and goes away when it is done', async () => {
  const second = insertJob(
    fakeJob({ sourceId: 'q2', title: 'Second <job>', company: 'Umbrella' }),
  ).jobId;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  const slow = {
    ...deps,
    llm: () =>
      ({
        label: 'slow',
        complete: async () => {
          await gate;
          return { content: 'Text' };
        },
      }) as unknown as LLMProvider,
  };
  await handlePress(press(`p:${jobId}`), chat, slow);
  await handlePress(press(`p:${second}`), chat, slow);
  assert.equal(notice(), 'Added to the queue, 1 before it');
  await handlePress(press(`p:${second}`), chat, slow);
  assert.equal(notice(), 'Already waiting, 1 before it');
  assert.equal(getDraftQueue().items.length, 2);
  release();
  await whenPrepared();

  const pinned = of('pinChatMessage');
  assert.equal(pinned.length, 1);
  const id = pinned[0]!.body.message_id;
  const shown = calls
    .filter((c) => c.body.text?.startsWith('✍️'))
    .map((c) => c.body.text as string);
  assert.ok(shown.some((t) => t.includes('Waiting (1)')));
  assert.ok(shown.some((t) => t.includes('Second &lt;job&gt; — Umbrella')));
  assert.ok(!shown.at(-1)!.includes('Waiting'));
  assert.deepEqual(
    of('deleteMessage').map((c) => c.body.message_id),
    [id],
  );
  assert.deepEqual(getDraftQueue(), { messageId: null, items: [] });
});

test('bot: the queue continues after a restart, even if its message was deleted', async () => {
  setDraftQueue({
    messageId: 5,
    items: [
      { jobId, language: 'es', focus: 'auto' },
      { jobId: 99999, language: 'auto', focus: 'auto' },
    ],
  });
  refuse.set('editMessageText', 'Bad Request: message to edit not found');
  resumeQueue(chat, deps);
  await whenPrepared();
  assert.equal(of('sendDocument').length, 2);
  assert.match(prompts[0]!, /Write in Spanish/);
  assert.ok(of('pinChatMessage').length >= 1);
  assert.deepEqual(getDraftQueue(), { messageId: null, items: [] });
});

test('bot: a queue message that cannot be updated does not stop the writing', async () => {
  refuse.set('pinChatMessage', 'not enough rights');
  refuse.set('deleteMessage', "message can't be deleted");
  await handlePress(press(`p:${jobId}`), chat, deps);
  await whenPrepared();
  assert.equal(of('sendDocument').length, 2);
  assert.equal(
    of('editMessageText').at(-1)!.body.text,
    'Nothing is being written.',
  );
});

test('bot: skip can be undone', async () => {
  const other = insertJob(
    fakeJob({ sourceId: 'other', title: 'Other', company: 'Initech' }),
  ).jobId;
  await handlePress(press(`s:${other}`), chat, deps);
  assert.equal(getJobStatus(other).status, 'skipped');
  const rows = of('editMessageReplyMarkup')[0]!.body.reply_markup
    .inline_keyboard;
  await handlePress(press(rows[0][0].callback_data), chat, deps);
  assert.equal(getJobStatus(other).status, 'new');
});

test('bot: the listener confirms updates and stops on request', async () => {
  setNotifySettings({
    ...getSettings().notify,
    telegramToken: 'TOKEN',
    telegramChatId: '42',
  });
  const offsets: number[] = [];
  let second!: () => void;
  const polledTwice = new Promise<void>((resolve) => (second = resolve));
  const polling = (async (
    url: string,
    init: { body: string; signal: AbortSignal },
  ) => {
    if (!url.endsWith('/getUpdates')) return fetchImpl(url, init as any);
    offsets.push(JSON.parse(init.body).offset);
    if (offsets.length === 1) {
      const callback_query = {
        id: 'q',
        from: { id: 42 },
        data: 'p:99999',
        message: { message_id: 1, chat: { id: 42 } },
      };
      return new Response(
        JSON.stringify({
          ok: true,
          result: [{ update_id: 5, callback_query }],
        }),
      );
    }
    second();
    return new Promise((_resolve, reject) =>
      init.signal.addEventListener('abort', () => reject(new Error('abort'))),
    );
  }) as unknown as typeof fetch;
  startBot({ ...deps, fetchImpl: polling });
  await polledTwice;
  await stopBot();
  assert.deepEqual(offsets, [0, 6]);
  assert.equal(notice(), 'That job is no longer saved');
});

test('document page: marks become layout and text is escaped', () => {
  const html = documentHtml(
    '# Ana\na@b.c\n\n## Skills\n- **SQL** & more\n- <script>x</script>',
    'CV',
  );
  assert.match(html, /<h1>Ana<\/h1>\n<p>a@b\.c<\/p>\n<h2>Skills<\/h2>/);
  assert.match(html, /<li><b>SQL<\/b> &amp; more<\/li>/);
  assert.ok(!html.includes('<script>'));

  // Written as plain text from the app: the headings are found.
  const plain = documentHtml(
    'Ana Example\nana@example.com\n\nEXPERIENCE\n\nDeveloper | Acme\n2020 – 2022\n- Built SQL\n\nEDUCATION\nDegree',
    'CV',
  );
  assert.match(plain, /<h1>Ana Example<\/h1>/);
  assert.match(plain, /<h2>EXPERIENCE<\/h2>\n<h3>Developer \| Acme<\/h3>/);
  assert.match(plain, /<h2>EDUCATION<\/h2>\n<p>Degree<\/p>/);
  assert.ok(!documentHtml('Dear team,\n\nHi.', 'Letter').includes('<h1>'));
});
