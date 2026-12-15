import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { before, test } from 'node:test';

process.env.JOB_PARSER_DB = join(
  mkdtempSync(join(tmpdir(), 'jp-test-')),
  'test.db',
);

let db: typeof import('../client.ts');
let settings: typeof import('./settings.ts');

before(async () => {
  db = await import('../client.ts');
  settings = await import('./settings.ts');
  const { runMigrations } = await import('../migrate.ts');
  await runMigrations(db.DB_PATH);
});

function writeRaw(key: string, value: unknown) {
  db.getDb()
    .prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    )
    .run(key, JSON.stringify(value));
}

test('old llm.cheap / llm.strong keys become a library once', () => {
  assert.deepEqual(settings.getSettings().llmModels, []);

  const groq = {
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'openai/gpt-oss-20b',
    apiKey: 'k1',
  };
  writeRaw('llm.cheap', groq);
  writeRaw('llm.strong', { ...groq }); // identical: one model, two slots

  const first = settings.getSettings();
  assert.equal(first.llmModels.length, 1);
  assert.equal(first.llmModels[0]?.label, 'Groq / openai/gpt-oss-20b');
  assert.equal(first.llmCheap?.apiKey, 'k1');
  assert.equal(first.llmSlots.cheap, first.llmSlots.strong);

  // The old keys are gone, and reading again changes nothing.
  const left = db
    .getDb()
    .prepare("SELECT key FROM settings WHERE key IN ('llm.cheap','llm.strong')")
    .all();
  assert.equal(left.length, 0);
  assert.deepEqual(settings.getSettings().llmModels, first.llmModels);
});

test('different old configs become two models', async () => {
  // A fresh library: remove the converted one, then convert two different configs.
  db.getDb().prepare("DELETE FROM settings WHERE key LIKE 'llm.%'").run();
  writeRaw('llm.cheap', {
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'a',
    apiKey: 'k1',
  });
  writeRaw('llm.strong', {
    baseUrl: 'https://api.openai.com/v1',
    model: 'b',
    apiKey: 'k2',
  });
  const s = settings.getSettings();
  assert.deepEqual(
    s.llmModels.map((m) => m.label),
    ['Groq / a', 'OpenAI / b'],
  );
  assert.equal(s.llmStrong?.model, 'b');
});
