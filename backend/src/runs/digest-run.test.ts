import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { before, test } from 'node:test';
import { fakeJob, fakeTarget } from '../fixtures.ts';

process.env.JOB_PARSER_DB = join(
  mkdtempSync(join(tmpdir(), 'jp-digest-')),
  'test.db',
);

// Imported after the DB path is set.
const { runMigrations } = await import('../db/migrate.ts');
const { DB_PATH } = await import('../db/client.ts');
const { insertJob, linkJobTarget, setDetScore, listUndigested } =
  await import('../db/repos/jobs.ts');
const { createTarget } = await import('../db/repos/targets.ts');
const { getSettings, setNotifySettings } =
  await import('../db/repos/settings.ts');
const { sendDigest } = await import('./digest-run.ts');
const { buildDigest } = await import('../domain/digest.ts');
const { findTelegramChat } = await import('../notify/telegram.ts');

function add(sourceId: string, title: string, rank: number) {
  const { jobId } = insertJob(
    fakeJob({ sourceId, title, url: `https://jobs.example/${sourceId}` }),
  );
  linkJobTarget(jobId, 't1');
  setDetScore(jobId, 't1', rank, rank);
  return jobId;
}

before(async () => {
  await runMigrations(DB_PATH);
  const { id: _id, createdAt: _c, updatedAt: _u, ...input } = fakeTarget();
  createTarget('t1', input);
  add('a', 'Good <Job> & more', 90);
  add('b', 'Fair job', 60);
  add('c', 'Weak job', 20);
});

test('digest: not sent and nothing marked while Telegram is not set up', async () => {
  const result = await sendDigest({ run: null });
  assert.equal(result.sent, false);
  assert.equal(result.included, 2);
  assert.equal(result.leftOut, 1);
  assert.equal(listUndigested().length, 3);
});

test('digest: sends the best new jobs once, escaped, and marks all considered', async () => {
  setNotifySettings({
    ...getSettings().notify,
    telegramToken: 'TOKEN',
    telegramChatId: '42',
  });
  const sent: { url: string; body: any }[] = [];
  const fetchImpl = (async (url: string, init: { body: string }) => {
    sent.push({ url, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ ok: true, result: {} }));
  }) as unknown as typeof fetch;

  const result = await sendDigest({ run: null, fetchImpl });
  assert.equal(result.sent, true);
  // A title, one message per job, then a closing one: only that one makes a sound.
  assert.equal(sent.length, 4);
  assert.match(sent[0]!.url, /botTOKEN\/sendMessage$/);
  assert.equal(sent[0]!.body.chat_id, '42');
  const [title, first, second, closing] = sent.map((m) => m.body);
  assert.match(first.text, /Good &lt;Job&gt; &amp; more/);
  assert.match(second.text, /Fair job/);
  assert.equal(first.disable_notification, true);
  assert.match(first.reply_markup.inline_keyboard[0][0].callback_data, /^p:/);
  assert.equal(closing.disable_notification, undefined);
  assert.match(title.text, /^<b>━━━ .+ ━━━<\/b>\n2 new jobs$/);
  assert.equal(title.disable_notification, true);
  assert.equal(closing.text, "That's all for today.");
  assert.equal(listUndigested().length, 0);

  // Nothing new: one short line, and a failed send marks nothing.
  const again = await sendDigest({ run: null, fetchImpl });
  assert.equal(again.messages.length, 1);
  assert.match(
    again.messages[0]!,
    /No new jobs worth a look today\.\n2 other matches are waiting in the app\.$/,
  );

  add('d', 'Later job', 80);
  const failing = (async () =>
    new Response(JSON.stringify({ ok: false, description: 'chat not found' }), {
      status: 400,
    })) as unknown as typeof fetch;
  await assert.rejects(
    sendDigest({ run: null, fetchImpl: failing }),
    /chat not found/,
  );
  assert.equal(listUndigested().length, 1);
});

test('digest text: board problems close the digest; and counts what waits', () => {
  const blocks = buildDigest({
    jobs: [],
    date: new Date(2026, 11, 16),
    waiting: 1,
    searchError: null,
    sources: [
      {
        id: 'a',
        label: 'LinkedIn',
        status: 'blocked',
        jobs: 0,
        requests: 3,
        errors: 0,
        ms: 1,
      },
      {
        id: 'b',
        label: 'Indeed',
        status: 'ok',
        jobs: 5,
        requests: 3,
        errors: 0,
        ms: 1,
      },
    ],
  });
  assert.deepEqual(
    blocks.map((b) => b.text),
    [
      '<b>━━━  Wednesday, December 16  ━━━</b>\nNo new jobs worth a look today.\n1 other match is waiting in the app.\n\n<i>Job boards</i>\nLinkedIn: blocked',
    ],
  );
});

test('findTelegramChat: the latest chat that wrote to the bot', async () => {
  const fetchImpl = (async () =>
    new Response(
      JSON.stringify({
        ok: true,
        result: [
          { message: { chat: { id: 1, first_name: 'Old' } } },
          { message: { chat: { id: 77, first_name: 'Ana' } } },
        ],
      }),
    )) as unknown as typeof fetch;
  assert.deepEqual(await findTelegramChat('T', fetchImpl), {
    chatId: '77',
    name: 'Ana',
  });
});

test('duplicates: the same company and title from another board is hidden and linked', async () => {
  const {
    insertJob: insert,
    listCopies,
    dedupeKey,
  } = await import('../db/repos/jobs.ts');
  assert.equal(
    dedupeKey({ company: 'Acme Inc.', title: 'Full-Stack Developer' }),
    'acme|full stack developer',
  );
  assert.equal(dedupeKey({ company: 'Confidencial', title: 'Dev' }), null);
  assert.equal(dedupeKey({ company: null, title: 'Dev' }), null);

  const first = insert(
    fakeJob({
      source: 'linkedin',
      sourceId: 'd1',
      company: 'Dupe Co',
      title: 'Data Analyst',
    }),
  );
  const second = insert(
    fakeJob({
      source: 'getonbrd',
      sourceId: 'd2',
      company: 'DUPE CO S.A.',
      title: 'Data  Analyst',
    }),
  );
  assert.equal(first.duplicateOf, undefined);
  assert.equal(second.duplicateOf, first.jobId);
  // Seen again later: still reported as a repeat.
  assert.equal(
    insert(fakeJob({ source: 'getonbrd', sourceId: 'd2' })).duplicateOf,
    first.jobId,
  );
  assert.deepEqual(
    listCopies(first.jobId).map((c) => c.source),
    ['getonbrd'],
  );
  assert.deepEqual(
    listCopies(second.jobId).map((c) => c.source),
    ['linkedin'],
  );
  linkJobTarget(second.jobId, 't1');
  assert.ok(!listUndigested().some((row) => row.job.id === second.jobId));
});
