import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fakeCv } from '../fixtures.ts';

const API_PORT = 38000 + Math.floor(Math.random() * 1000);
const LLM_PORT = API_PORT + 1000;
process.env.JOB_PARSER_DB = join(
  mkdtempSync(join(tmpdir(), 'jp-test-')),
  'test.db',
);

const base = `http://127.0.0.1:${API_PORT}`;
let api: Server;
let fakeLlm: Server;
let jobId = 0;

async function call(method: string, path: string, body?: unknown) {
  const res = await fetch(base + path, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

before(async () => {
  // A tiny OpenAI-compatible server so no real LLM is ever called.
  fakeLlm = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const system = JSON.parse(raw).messages[0].content as string;
      let content = 'TAILORED TEXT';
      if (system.includes('free-text description')) {
        content = JSON.stringify({
          name: 'Frontend Developer',
          searchTerms: ['Frontend Developer'],
          preferredKeywords: ['React'],
          excludedTitleKeywords: ['intern'],
          queries: ['frontend developer', 'react developer'],
          queriesEs: ['desarrollador frontend', 'Desarrollador Frontend'],
        });
      } else if (system.includes('edit an existing job-search target')) {
        const target = JSON.parse(raw).messages[1].content as string;
        content = JSON.stringify({
          name: 'Frontend Developer',
          searchTerms: ['Frontend Developer', 'Desarrollador Frontend'],
          // preferredKeywords is left out on purpose: the current ones are kept.
          excludedTitleKeywords: target.includes('"intern"')
            ? ['intern', 'pasante']
            : [],
          queries: ['frontend developer'],
          queriesEs: ['desarrollador frontend', 'programador react'],
        });
      } else if (system.includes('fill in a job application')) {
        content = '{"fields":{"f1":{"about":"x","use":"a1","sure":true}}}';
      } else if (system.includes('open questions of a job application')) {
        content = '{"answers":{"q1":"I enjoy it."}}';
      } else if (system.includes('read the text of a web page')) {
        content = JSON.stringify({
          isPosting: !raw.includes('Sign in to continue'),
          title: 'Gardener',
          company: 'Green Co',
          location: 'Remote (Argentina)',
          workMode: 'remote',
          datePosted: null,
          firstWords: 'We look for a gardener',
          lastWords: 'good pay and free plants.',
        });
      } else if (system.includes('build their master profile')) {
        // What the model was sent comes back in the reply, so tests can check it.
        const sent = JSON.parse(raw).messages[1].content;
        content = JSON.stringify({
          profile: {
            identity: {
              name: 'Ana Example',
              location: 'Testville',
              headline: 'Tester',
              email: '[email]',
              phone: '',
            },
            experience: [
              {
                type: 'employment',
                organization: 'Acme',
                role: 'Tester',
                startDate: '2021-02',
                endDate: null,
                description: ['Tested apps'],
              },
            ],
            education: [],
            skills: [{ category: 'Tools', items: ['Jira'] }],
            languages: [{ language: 'English', level: 'C1' }],
          },
          reply: JSON.stringify(sent),
          jobsWanted: raw.includes('I am looking for frontend work')
            ? ['Frontend developer with React, mid level', 'short']
            : [],
          // Names in another case still find the saved search; unknown ones are dropped.
          targetChanges: raw.includes('Change my tester search')
            ? [
                { target: 'CHAT TESTER', change: 'Also look for QA jobs' },
                { target: 'No such search', change: 'Anything' },
              ]
            : [],
        });
      } else if (raw.includes('What colour is this square')) {
        content = 'Red';
      } else if (system.includes('prepare practice questions')) {
        content = JSON.stringify({
          questions: ['One?', 'Two?', 'Three?', 'Four?', 'Five?', 'Six?'].map(
            (question) => ({ question, why: 'w', hint: 'h' }),
          ),
        });
      } else if (system.includes('just heard an answer')) {
        // An unusable reply stands for a model that fails here.
        content = raw.includes('BREAK')
          ? 'sorry'
          : JSON.stringify({
              followUp: raw.includes('so vague') ? 'Such as?' : null,
            });
      } else if (system.includes('review a practice job interview')) {
        const sent = JSON.parse(raw).messages[1].content as string;
        content = raw.includes('UNREADABLE')
          ? 'no json here'
          : JSON.stringify({
              answers: [
                { n: 1, good: 'g', fix: 'f', better: sent.slice(-900) },
              ],
              workOn: ['a', 'b', 'c', 'd'],
              gaps: [{ gap: 'x', say: 'y' }, { gap: 'no way out' }],
            });
        if (
          raw.includes(fakeCv.identity.name) ||
          raw.includes(fakeCv.identity.email)
        )
          content = 'the model saw contact details';
      } else if (system.includes('rate how well')) {
        content = '```json\n{"score": 90, "reason": "Strong React match"}\n```';
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [{ message: { content }, finish_reason: 'stop' }],
        }),
      );
    });
  });
  await new Promise<void>((r) => fakeLlm.listen(LLM_PORT, '127.0.0.1', r));

  const { runMigrations } = await import('../db/migrate.ts');
  const { DB_PATH } = await import('../db/client.ts');
  const { createApiServer, listen } = await import('./server.ts');
  await runMigrations(DB_PATH);
  api = createApiServer({
    port: API_PORT,
    allowedOrigins: ['http://localhost:5173'],
  });
  await listen(api, API_PORT);
});

after(async () => {
  api.close();
  fakeLlm.close();
  (await import('../db/client.ts')).close();
});

test('health reports an empty setup', async () => {
  const res = await call('GET', '/api/health');
  assert.equal(res.body.restartNeeded, false);
  assert.equal(res.status, 200);
  assert.equal(res.body.setup.profileLoaded, false);
});

test('rejects unknown hosts and non-JSON bodies', async () => {
  const bad = await fetch(base + '/api/health', {
    headers: { Host: 'evil.example' },
  }).catch(() => null);
  // fetch forbids overriding Host in some runtimes; only assert when it was sent.
  if (bad && bad.status !== 200) assert.equal(bad.status, 403);
  const res = await fetch(base + '/api/profile', {
    method: 'PUT',
    body: 'x',
    headers: { 'Content-Type': 'text/plain' },
  });
  assert.equal(res.status, 415);
});

test('profile: invalid CV gives field errors, valid CV is stored', async () => {
  const bad = await call('PUT', '/api/profile', { identity: {} });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.error.code, 'invalid_profile');
  assert.ok(bad.body.error.details.length > 0);

  const ok = await call('PUT', '/api/profile', fakeCv);
  assert.equal(ok.status, 200);
  assert.equal(
    (await call('GET', '/api/profile')).body.masterCv.identity.name,
    'Ana Example',
  );
});

const LLM_URL = `http://127.0.0.1:${LLM_PORT}`;

async function waitForRun(id: number) {
  let run = (await call('GET', `/api/searches/${id}`)).body;
  for (let i = 0; i < 50 && run.state === 'running'; i++) {
    await new Promise((r) => setTimeout(r, 100));
    run = (await call('GET', `/api/searches/${id}`)).body;
  }
  return run;
}

test('models: saved library, write-only keys, slots, and an empty slot is allowed', async () => {
  const empty = await call('GET', '/api/settings');
  assert.deepEqual(empty.body.llm, {
    models: [],
    slots: { cheap: null, strong: null },
  });

  const created = await call('POST', '/api/models', {
    baseUrl: LLM_URL,
    model: 'm',
    apiKey: 'secret-key',
  });
  assert.equal(created.status, 201);
  assert.deepEqual(created.body, {
    id: `127-0-0-1-${LLM_PORT}-m`,
    label: `127.0.0.1:${LLM_PORT} / m`,
    baseUrl: LLM_URL,
    model: 'm',
    hasKey: true,
    images: null,
  });
  const id = created.body.id;

  // Same provider and model is a duplicate; bad input is rejected.
  assert.equal(
    (
      await call('POST', '/api/models', {
        baseUrl: LLM_URL,
        model: 'm',
        apiKey: 'x',
      })
    ).status,
    409,
  );
  for (const bad of [
    { baseUrl: LLM_URL, model: '', apiKey: 'x' },
    { baseUrl: 'ftp://nope', model: 'm2', apiKey: 'x' },
  ]) {
    assert.equal((await call('POST', '/api/models', bad)).status, 400);
  }

  // A key is optional: local servers need none.
  const keyless = await call('POST', '/api/models', {
    baseUrl: LLM_URL,
    model: 'local',
  });
  assert.equal(keyless.status, 201);
  assert.equal(keyless.body.hasKey, false);
  assert.equal(
    (await call('DELETE', `/api/models/${keyless.body.id}`)).status,
    204,
  );

  // Editing without a key keeps the stored key; the label follows the model.
  const edited = await call('PUT', `/api/models/${id}`, { model: 'm-renamed' });
  assert.equal(edited.body.hasKey, true);
  assert.equal(edited.body.label, `127.0.0.1:${LLM_PORT} / m-renamed`);
  await call('PUT', `/api/models/${id}`, { model: 'm' });

  const res = await call('PUT', '/api/settings', {
    llm: { slots: { cheap: id } },
    search: { platforms: ['indeed'], llmTopN: 5 },
  });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.llm.slots, { cheap: id, strong: null });
  assert.ok(!JSON.stringify(res.body).includes('secret-key'));
  assert.equal(
    (await call('PUT', '/api/settings', { llm: { slots: { cheap: 'nope' } } }))
      .status,
    400,
  );
  assert.equal(
    (await call('GET', '/api/health')).body.setup.llmCheapConfigured,
    true,
  );

  const tested = await call('POST', `/api/models/${id}/test`);
  assert.equal(tested.status, 200);
  assert.equal(tested.body.ok, true);
  // The test also learns whether the model reads pictures, and keeps it.
  assert.equal(tested.body.images, true);
  assert.equal(
    (await call('GET', '/api/settings')).body.llm.models.find(
      (m: { id: string }) => m.id === id,
    ).images,
    true,
  );
  assert.equal((await call('POST', '/api/models/missing/test')).status, 404);

  // No model at all is allowed: the slot is just empty.
  assert.equal(
    (await call('PUT', '/api/settings', { llm: { slots: { cheap: null } } }))
      .status,
    200,
  );
  assert.equal(
    (await call('GET', '/api/health')).body.setup.llmCheapConfigured,
    false,
  );
  assert.equal(
    (
      await call('POST', '/api/targets/draft', {
        description: 'frontend jobs please',
      })
    ).status,
    409,
  );

  // Removing a model in use empties its slot, but not while a search runs.
  await call('PUT', '/api/settings', { llm: { slots: { cheap: id } } });
  const { createSearchRun, finishSearchRun } =
    await import('../db/repos/searches.ts');
  const running = createSearchRun({
    scrape: false,
    llm: 'ok',
    fetched: 0,
    sources: [],
    errors: [],
    targets: {},
  });
  const blocked = await call('DELETE', `/api/models/${id}`);
  assert.equal(blocked.status, 409);
  assert.equal(blocked.body.error.code, 'search_running');
  finishSearchRun(running, 'done', null);
  assert.equal((await call('DELETE', `/api/models/${id}`)).status, 204);
  const after = await call('GET', '/api/settings');
  assert.deepEqual(after.body.llm, {
    models: [],
    slots: { cheap: null, strong: null },
  });

  // Put the everyday model back for the tests that follow.
  const again = await call('POST', '/api/models', {
    baseUrl: LLM_URL,
    model: 'm',
    apiKey: 'secret-key',
  });
  await call('PUT', '/api/settings', {
    llm: { slots: { cheap: again.body.id } },
  });

  const indeed = res.body.supportedPlatforms.find(
    (p: { id: string }) => p.id === 'indeed',
  );
  assert.deepEqual(indeed, {
    id: 'indeed',
    label: 'Indeed',
    needsBrowser: false,
    countries: indeed.countries,
    available: true,
  });
  assert.equal(
    (await call('PUT', '/api/settings', { search: { platforms: ['nope'] } }))
      .status,
    400,
  );
});

test('claude code: only a program that says it is Claude Code is saved', async () => {
  const before = await call('GET', '/api/claude-code');
  assert.equal(before.status, 200);
  assert.equal(before.body.found, before.body.path !== null);
  // Not there, a folder without it, and a real program with another name.
  for (const path of [
    '/no/such/claude',
    import.meta.dirname,
    process.execPath,
  ]) {
    const res = await call('PUT', '/api/claude-code', { path });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'claude_not_found');
  }
  assert.equal((await call('PUT', '/api/claude-code', {})).status, 400);
  assert.deepEqual((await call('GET', '/api/claude-code')).body, before.body);
});

test('claude code: its models are read from its answer, and choosing one saves and uses it', async () => {
  const { modelsIn } = await import('../llm/claude-code.ts');
  const { chooseClaude, claudeInUse } = await import('../domain/llm-models.ts');
  const answer = JSON.stringify({
    type: 'control_response',
    response: {
      response: {
        models: [
          { value: 'default', displayName: 'Default' },
          { value: 'small', displayName: 'Small 9', description: 'Fast' },
          { value: 'claude-small-8', displayName: 'Small 8' },
        ],
      },
    },
  });
  assert.equal(modelsIn(answer.slice(0, 80)), null);
  const offered = modelsIn(`{"type":"system"}\n${answer}\n`)!;
  assert.deepEqual(
    offered.map((m) => [m.id, m.name, m.newest]),
    [
      ['small', 'Small 9', true],
      ['claude-small-8', 'Small 8', false],
    ],
  );

  const before = (await call('GET', '/api/settings')).body.llm;
  assert.throws(() => chooseClaude({ everyday: 'other' }, offered), /offers/);
  chooseClaude({ everyday: 'small' }, offered);
  chooseClaude({ everyday: 'small', writing: 'small' }, offered);
  const after = (await call('GET', '/api/settings')).body.llm;
  assert.equal(after.models.length, before.models.length + 1);
  assert.equal(after.slots.cheap, after.slots.strong);
  assert.equal(claudeInUse().writing?.claude, 'small');

  // Back to how the other tests expect it.
  await call('PUT', '/api/settings', { llm: { slots: before.slots } });
  await call('DELETE', `/api/models/${after.slots.cheap}`);

  // Without the program there is nothing to offer or update.
  process.env.CLAUDE_BIN = '/no/such/claude';
  try {
    for (const [method, path] of [
      ['GET', '/api/claude-code/models'],
      ['PUT', '/api/claude-code/models'],
      ['POST', '/api/claude-code/update'],
    ] as const) {
      const res = await call(method, path, method === 'PUT' ? {} : undefined);
      assert.equal(res.body.error.code, 'claude_not_found');
    }
  } finally {
    delete process.env.CLAUDE_BIN;
  }
});

test('backup: folder is checked, then Back up now writes a copy', async () => {
  assert.equal((await call('POST', '/api/backup')).status, 400);
  for (const folder of ['relative/path', 5]) {
    const bad = await call('PUT', '/api/settings', { backup: { folder } });
    assert.equal(bad.status, 400);
  }
  const folder = mkdtempSync(join(tmpdir(), 'jp-api-backup-'));
  const saved = await call('PUT', '/api/settings', {
    backup: { folder, keep: 3 },
  });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.backup.folder, folder);
  assert.equal(saved.body.backup.last, null);
  const done = await call('POST', '/api/backup');
  assert.equal(done.status, 200);
  assert.equal(done.body.error, null);
  assert.equal(readdirSync(folder).length, 1);
  const after = await call('GET', '/api/settings');
  assert.equal(after.body.backup.last.file, done.body.file);
  await call('PUT', '/api/settings', { backup: { folder: '' } });
});

test('browser: settings validation, screens, and open refuses bad input', async () => {
  assert.equal(
    (await call('PUT', '/api/settings', { browser: { screen: 'left' } }))
      .status,
    400,
  );
  const saved = await call('PUT', '/api/settings', {
    browser: {
      screen: 1,
      keepOpen: true,
      executablePath: '/nonexistent/chrome',
    },
  });
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.body.browser, {
    executablePath: '/nonexistent/chrome',
    screen: 1,
    keepOpen: true,
  });

  const screens = await call('GET', '/api/browser/screens');
  assert.equal(screens.status, 200);
  assert.ok(Array.isArray(screens.body.screens));

  assert.equal(
    (await call('POST', '/api/browser/open', { url: 'file:///etc/passwd' }))
      .status,
    400,
  );
  // A missing browser is reported, never launched, so the test opens no window.
  const unavailable = await call('POST', '/api/browser/open', {});
  assert.equal(unavailable.status, 409);
  assert.equal(unavailable.body.error.code, 'browser_unavailable');

  await call('PUT', '/api/settings', {
    browser: { screen: 'secondary', keepOpen: false, executablePath: null },
  });
});

test('targets: a draft through an AI chat outside the app', async () => {
  const description = 'I want frontend React jobs';
  const prompt = await call('POST', '/api/targets/draft/prompt', {
    description,
  });
  assert.equal(prompt.status, 200);
  assert.match(prompt.body.prompt, /Return only JSON/);
  assert.match(prompt.body.prompt, /I want frontend React jobs/);

  const draft = await call('POST', '/api/targets/draft/answer', {
    description,
    answer:
      'Here it is:\n{"name":"Frontend","searchTerms":["frontend"],"queries":["developer","Developer"],"queriesEs":["desarrollador"],"excludedTitleKeywords":["Senior","nurse"]}',
  });
  assert.equal(draft.status, 200);
  assert.deepEqual(draft.body.queries, ['developer']);
  // Level words never come in from a model's answer.
  assert.deepEqual(draft.body.excludedTitleKeywords, ['nurse']);
  assert.equal(draft.body.description, description);

  const bad = await call('POST', '/api/targets/draft/answer', {
    description,
    answer: 'I cannot help with that.',
  });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.error.code, 'invalid_answer');
});

test('targets: draft via cheap LLM, then CRUD', async () => {
  const draft = await call('POST', '/api/targets/draft', {
    description: 'I want frontend React jobs',
  });
  assert.equal(draft.status, 200);
  assert.deepEqual(draft.body.queries, [
    'frontend developer',
    'react developer',
  ]);
  // Case-insensitive duplicates are dropped.
  assert.deepEqual(draft.body.queriesEs, ['desarrollador frontend']);

  const created = await call('POST', '/api/targets', {
    ...draft.body,
    remotePolicy: 'remote_ok',
    remoteRegions: ['Argentina'],
    onsiteCities: ['Córdoba'],
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.id, 'frontend-developer');
  assert.deepEqual(created.body.queriesEs, ['desarrollador frontend']);
  assert.equal((await call('POST', '/api/targets', draft.body)).status, 409);

  // A new target with no places starts with the home country, Latin America and the profile's city.
  const placeless = await call('POST', '/api/targets', {
    ...draft.body,
    name: 'No places yet',
    remoteRegions: [],
    onsiteCities: [],
  });
  assert.equal(placeless.status, 201);
  assert.ok(placeless.body.remoteRegions.length > 0);
  assert.equal(
    (await call('DELETE', '/api/targets/no-places-yet')).status < 300,
    true,
  );
  // The city from the first setup step comes before the profile's.
  assert.equal(
    (await call('PUT', '/api/settings', { search: { city: 'Rosario' } }))
      .status,
    200,
  );
  const nearHome = await call('POST', '/api/targets', {
    ...draft.body,
    name: 'Near home',
    remoteRegions: [],
    onsiteCities: [],
  });
  assert.deepEqual(nearHome.body.onsiteCities, ['Rosario']);
  await call('DELETE', '/api/targets/near-home');
  await call('PUT', '/api/settings', { search: { city: '' } });

  const updated = await call('PUT', '/api/targets/frontend-developer', {
    ...created.body,
    enabled: true,
    name: 'Frontend Dev',
  });
  assert.equal(updated.body.name, 'Frontend Dev');
  assert.equal(
    (await call('PUT', '/api/targets/missing', created.body)).status,
    404,
  );
});

test('targets: AI revise proposes changes without saving anything', async () => {
  const current = {
    name: 'Frontend Developer',
    searchTerms: ['Frontend Developer'],
    preferredKeywords: ['React'],
    excludedTitleKeywords: ['intern'],
    queries: ['frontend developer', 'react developer'],
    queriesEs: [],
  };
  const res = await call('POST', '/api/targets/revise', {
    target: current,
    instruction: 'Add Spanish terms',
  });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.target.preferredKeywords, ['React']);
  assert.deepEqual(res.body.target.queriesEs, [
    'desarrollador frontend',
    'programador react',
  ]);
  assert.deepEqual(res.body.changes, [
    {
      field: 'searchTerms',
      added: ['Desarrollador Frontend'],
      removed: [],
    },
    { field: 'excludedTitleKeywords', added: ['pasante'], removed: [] },
    { field: 'queries', added: [], removed: ['react developer'] },
    {
      field: 'queriesEs',
      added: ['desarrollador frontend', 'programador react'],
      removed: [],
    },
  ]);

  // Nothing was saved.
  const stored = await call('GET', '/api/targets');
  assert.ok(
    stored.body.every((t: { queriesEs: string[] }) => t.queriesEs.length <= 1),
  );

  for (const bad of [
    { target: current, instruction: 'x' },
    { target: current },
    { target: { ...current, searchTerms: 'nope' }, instruction: 'Add Spanish' },
    { instruction: 'Add Spanish' },
  ]) {
    assert.equal((await call('POST', '/api/targets/revise', bad)).status, 400);
  }
});

test('jobs: linked jobs get scored and ranked by a no-scrape search', async () => {
  const { insertJob, linkJobTarget } = await import('../db/repos/jobs.ts');
  const { fakeJob } = await import('../fixtures.ts');
  const good = insertJob(fakeJob({ sourceId: 'good' }));
  const poor = insertJob(
    fakeJob({
      sourceId: 'poor',
      title: 'Warehouse Operator',
      description: 'Lift boxes',
      datePosted: new Date(Date.now() - 20 * 86_400_000)
        .toISOString()
        .slice(0, 10),
    }),
  );
  linkJobTarget(good.jobId, 'frontend-developer');
  linkJobTarget(poor.jobId, 'frontend-developer');
  jobId = good.jobId;

  const start = await call('POST', '/api/searches', { scrape: false });
  assert.equal(start.status, 202);

  let run = start.body;
  for (let i = 0; i < 50 && run.state === 'running'; i++) {
    await new Promise((r) => setTimeout(r, 100));
    run = (await call('GET', `/api/searches/${start.body.id}`)).body;
  }
  assert.equal(run.state, 'done');
  assert.equal(run.progress.targets['frontend-developer'].llmScored, 2);

  const list = await call('GET', '/api/jobs?sort=score');
  assert.equal(list.body[0].job.id, good.jobId);
  assert.equal(list.body[0].best.llmScore, 90);
  assert.ok(list.body[0].best.rank > list.body[1].best.rank);
  assert.equal('description' in list.body[0].job, false);
});

test('jobs: each run rates the next best unrated jobs, not the same top ones', async () => {
  const { scoreTarget } = await import('../domain/scoring/score-target.ts');
  const { getProfile } = await import('../db/repos/profile.ts');
  const { getTarget } = await import('../db/repos/targets.ts');
  const { getJobScores, listTargetJobs } = await import('../db/repos/jobs.ts');
  const target = {
    ...getTarget('frontend-developer')!,
    description: 'changed, so every rating is stale',
  };
  const llm = {
    label: 'fake',
    complete: async () => ({ content: '{"score": 50, "reason": "ok"}' }),
  } as never;
  for (const expected of [1, 1, 0]) {
    const result = await scoreTarget(target, getProfile()!, {
      llm,
      llmTopN: 1,
    });
    assert.equal(result.llmScored, expected);
  }
  assert.ok(listTargetJobs(target.id).every((row) => row.llmScore === 50));
  // A rating that is out of date still counts when nothing rates the job again.
  const rankOf = () => getJobScores(jobId)[0]!;
  const before = rankOf().rank;
  await scoreTarget(
    { ...target, description: 'changed again' },
    getProfile()!,
    {
      llm: null,
      llmTopN: 0,
    },
  );
  assert.equal(rankOf().rank, before);
  assert.notEqual(rankOf().rank, rankOf().detScore);
  // Put back the ratings the following tests expect.
  const again = await call('POST', '/api/searches', { scrape: false });
  await waitForRun(again.body.id);
});

test('jobs: the rating model is saved, and only an explicit rerate rates again', async () => {
  const detail = await call('GET', `/api/jobs/${jobId}`);
  assert.equal(detail.body.scores[0].llmModel, `127.0.0.1:${LLM_PORT} / m`);

  // Switching the everyday model does not re-rate by itself.
  const second = await call('POST', '/api/searches', { scrape: false });
  const run2 = await waitForRun(second.body.id);
  assert.equal(run2.progress.targets['frontend-developer'].llmScored, 0);

  const third = await call('POST', '/api/searches', {
    scrape: false,
    rerate: true,
  });
  const run3 = await waitForRun(third.body.id);
  assert.equal(run3.progress.targets['frontend-developer'].llmScored, 2);
  assert.equal(
    (await call('POST', '/api/searches', { scrape: false, rerate: 'yes' }))
      .status,
    400,
  );
});

test('jobs: status/rating patch and filtering', async () => {
  const patch = await call('PATCH', `/api/jobs/${jobId}`, {
    status: 'interested',
    rating: 1,
  });
  assert.deepEqual(patch.body, { status: 'interested', rating: 1, notes: '' });
  assert.equal(
    (await call('GET', '/api/jobs?status=interested')).body.length,
    1,
  );
  assert.equal(
    (await call('PATCH', `/api/jobs/${jobId}`, { rating: 5 })).status,
    400,
  );
  assert.equal((await call('GET', '/api/jobs/99999')).status, 404);
});

test('applications: marking applied logs it; stage and date can be recorded', async () => {
  const path = `/api/jobs/${jobId}`;
  assert.equal(
    (await call('PATCH', `${path}/application`, { stage: 'replied' })).status,
    409,
  );
  await call('PATCH', path, { status: 'applied' });
  const job = (await call('GET', path)).body;
  assert.equal(job.application.stage, 'applied');
  assert.equal(job.job.apply.method, 'board');

  // Taken back with nothing recorded: the entry goes away.
  await call('PATCH', path, { status: 'interested' });
  assert.equal((await call('GET', path)).body.application, null);

  await call('PATCH', path, { status: 'applied' });
  const updated = await call('PATCH', `${path}/application`, {
    stage: 'interview',
    appliedOn: '2026-01-31',
  });
  assert.equal(updated.body.stage, 'interview');
  for (const bad of [
    { stage: 'maybe' },
    { appliedOn: '2026-02-31' },
    { resumeDocumentId: 999 },
  ]) {
    assert.equal((await call('PATCH', `${path}/application`, bad)).status, 400);
  }
  const list = (await call('GET', '/api/applications')).body;
  assert.equal(list.length, 1);
  assert.equal(list[0].appliedOn, '2026-01-31');

  // A recorded stage survives the mark being taken back.
  await call('PATCH', path, { status: 'interested' });
  assert.equal((await call('GET', '/api/applications')).body.length, 0);
  assert.equal((await call('GET', path)).body.application.stage, 'interview');
});

test('apply helper: exported prompt, and tailoring needs the strong LLM', async () => {
  const prompt = await call('POST', `/api/jobs/${jobId}/prompt`, {});
  assert.equal(prompt.status, 200);
  assert.ok(prompt.body.prompt.includes('Ana Example'));
  assert.ok(prompt.body.prompt.includes('We use React and TypeScript.'));
  assert.ok(prompt.body.prompt.includes('.docx'));
  const plain = await call('POST', `/api/jobs/${jobId}/prompt`, {
    asFile: false,
  });
  assert.ok(!plain.body.prompt.includes('.docx'));

  const blocked = await call('POST', `/api/jobs/${jobId}/tailor`, {
    kind: 'resume',
  });
  assert.equal(blocked.status, 409);

  const statusNow = async () =>
    (await call('GET', `/api/jobs/${jobId}`)).body.status.status;
  await call('PATCH', `/api/jobs/${jobId}`, { status: 'new' });

  const big = await call('POST', '/api/models', {
    baseUrl: LLM_URL,
    model: 'big',
    apiKey: 'k2',
  });
  await call('PUT', '/api/settings', {
    llm: { slots: { strong: big.body.id } },
  });
  const tailored = await call('POST', `/api/jobs/${jobId}/tailor`, {
    kind: 'resume',
  });
  assert.equal(tailored.status, 200);
  assert.equal(tailored.body.document.content, 'TAILORED TEXT');
  // Writing for a new job marks it interested; a job already applied to stays so.
  assert.equal(await statusNow(), 'interested');
  await call('PATCH', `/api/jobs/${jobId}`, { status: 'applied' });
  // The saved model is the label, so it stays meaningful if the model is removed.
  assert.equal(tailored.body.document.model, `127.0.0.1:${LLM_PORT} / big`);

  // One draft can use another saved model without changing the slot.
  const other = await call('POST', `/api/jobs/${jobId}/tailor`, {
    kind: 'resume',
    modelId: (await call('GET', '/api/settings')).body.llm.models.find(
      (m: { model: string }) => m.model === 'm',
    ).id,
  });
  assert.equal(other.body.document.model, `127.0.0.1:${LLM_PORT} / m`);
  assert.equal(await statusNow(), 'applied');
  await call('PATCH', `/api/jobs/${jobId}`, { status: 'interested' });
  assert.equal(
    (
      await call('POST', `/api/jobs/${jobId}/tailor`, {
        kind: 'resume',
        modelId: 'nope',
      })
    ).status,
    404,
  );

  const detail = await call('GET', `/api/jobs/${jobId}`);
  assert.equal(detail.body.documents.length, 4);

  // Only a saved CV or letter of this job has a PDF, not an exported prompt.
  const promptId = prompt.body.document.id;
  for (const id of [promptId, 99999]) {
    const pdf = await call('POST', `/api/jobs/${jobId}/documents/${id}/pdf`);
    assert.equal(pdf.status, 404);
  }
});

test('stats: outcomes per board and target, and learning needs enough ratings', async () => {
  const stats = await call('GET', '/api/stats');
  assert.equal(stats.status, 200);
  assert.ok(stats.body.targets['frontend-developer'].saved >= 1);
  assert.ok(Object.values(stats.body.sources).some((s: any) => s.saved >= 1));
  assert.equal(stats.body.scoring.minEach, 10);
  assert.equal(stats.body.scoring.learned, null);

  const learn = await call('POST', '/api/scoring/learn');
  assert.equal(learn.status, 409);
  assert.equal(learn.body.error.code, 'not_enough_ratings');

  const mine = {
    title: 50,
    keywords: 20,
    skills: 20,
    recency: 0,
    location: 10,
  };
  for (const bad of [
    { ...mine, title: 60 },
    { ...mine, title: -10, keywords: 80 },
    { title: 100 },
  ]) {
    assert.equal((await call('PUT', '/api/scoring/weights', bad)).status, 400);
  }
  assert.equal((await call('PUT', '/api/scoring/weights', mine)).status, 200);
  const tuned = (await call('GET', '/api/stats')).body.scoring.learned;
  assert.deepEqual(tuned.weights, mine);
  assert.equal(tuned.manual, true);

  assert.equal((await call('DELETE', '/api/scoring/learn')).status, 204);
  const back = await call('GET', '/api/stats');
  assert.equal(back.body.scoring.learned, null);
});

test('capture: saves wanted cards, fills descriptions later, and lists launch links', async () => {
  const card = {
    sourceId: 'cap-1',
    title: 'Senior Frontend Developer',
    company: 'Capture Co',
    location: 'Córdoba, Argentina',
    url: 'https://example.com/jobs/cap-1',
    datePosted: '2026-12-14',
    workMode: 'hybrid',
  };
  const first = await call('POST', '/api/capture', {
    source: 'linkedin',
    jobs: [card, { ...card, sourceId: 'cap-2', title: 'Warehouse Lead' }],
  });
  assert.equal(first.status, 200);
  const [saved, skipped] = first.body.results;
  assert.equal(saved.state, 'new');
  assert.equal(typeof saved.rank, 'number');
  assert.equal(saved.status, 'new');
  assert.equal(skipped.state, 'skipped');

  const again = await call('POST', '/api/capture', {
    source: 'linkedin',
    jobs: [
      { ...card, description: 'React and TypeScript, hybrid in Córdoba.' },
    ],
  });
  assert.equal(again.body.results[0].state, 'known');
  const job = await call('GET', `/api/jobs/${saved.jobId}`);
  assert.match(job.body.job.description, /React and TypeScript/);
  assert.match(job.body.job.location, /Hybrid/);

  assert.equal(
    (await call('POST', '/api/capture', { source: 'monster', jobs: [] }))
      .status,
    400,
  );
  assert.equal(
    (
      await call('POST', '/api/capture', {
        source: 'linkedin',
        jobs: [{ ...card, url: 'javascript:alert(1)' }],
      })
    ).status,
    400,
  );

  const pad = await call('GET', '/api/launchpad');
  const boards = new Set(pad.body.links.map((l: { board: string }) => l.board));
  assert.deepEqual([...boards].sort(), ['indeed', 'linkedin']);
  assert.ok(
    pad.body.links.some(
      (l: { board: string; url: string }) =>
        l.board === 'linkedin' &&
        l.url.includes('keywords=frontend%20developer') &&
        l.url.includes('sortBy=DD'),
    ),
  );
});

test('jobs: counts per list, and applied jobs carry their application', async () => {
  const before = (await call('GET', '/api/jobs/counts')).body;
  const some = (await call('GET', '/api/jobs?status=new&limit=1')).body[0];
  await call('PATCH', `/api/jobs/${some.job.id}`, { status: 'applied' });
  const after = (await call('GET', '/api/jobs/counts')).body;
  assert.equal(after.new, before.new - 1);
  assert.equal(after.applied, before.applied + 1);
  const applied = (await call('GET', '/api/jobs?status=applied&sort=applied'))
    .body;
  const mine = applied.find(
    (i: { job: { id: number } }) => i.job.id === some.job.id,
  );
  assert.equal(mine.application.stage, 'applied');
  assert.match(mine.application.appliedOn, /^\d{4}-\d{2}-\d{2}$/);
  const detail = (await call('GET', `/api/jobs/${some.job.id}`)).body;
  assert.ok('workMode' in detail.facts && 'eligibility' in detail.facts);
  await call('PATCH', `/api/jobs/${some.job.id}`, { status: 'new' });
  assert.deepEqual((await call('GET', '/api/jobs/counts')).body, before);
  assert.equal((await call('GET', '/api/jobs/counts?target=nope')).body.new, 0);
});

test('jobs: the search finds words in any order, names before mentions', async () => {
  const jobs = [
    {
      sourceId: 's1',
      title: 'React Frontend Developer',
      description: 'Zyxtrel is a client.',
    },
    { sourceId: 's2', title: 'Frontend Developer', company: 'Zyxtrél Labs' },
  ].map((job) => ({
    company: 'Other Co',
    location: 'Córdoba, Argentina',
    url: `https://example.com/jobs/${job.sourceId}`,
    ...job,
  }));
  await call('POST', '/api/capture', { source: 'linkedin', jobs });
  const find = async (words: string) =>
    (
      await call('GET', `/api/jobs?search=${encodeURIComponent(words)}`)
    ).body.map((i: { job: { sourceId: string } }) => i.job.sourceId);
  assert.deepEqual(await find('zyxtrel'), ['s2', 's1']);
  assert.deepEqual(await find('  CORDOBA zyx react '), ['s1']);
  // Beginnings of words count, middles do not; symbols are plain text.
  assert.deepEqual(await find('yxtrel'), []);
  assert.deepEqual(await find('zyxtrel ('), []);
});

test('forms: saved answers, matching, recognizing and drafting', async () => {
  const bad = await call('PUT', '/api/forms/answers', { salaryUsd: '2.000' });
  assert.equal(bad.status, 400);
  const saved = await call('PUT', '/api/forms/answers', {
    salaryUsd: '2000',
    workCountries: ['Argentina', ''],
    custom: [{ question: 'Can you work US hours?', answer: 'Yes' }],
  });
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.body.workCountries, ['Argentina']);
  assert.equal(saved.body.custom[0].id, 'a1');

  const fields = [
    { key: 'k1', kind: 'email', label: 'Email' },
    { key: 'k2', kind: 'textarea', label: 'Why this job?' },
    { key: 'k3', kind: 'text', label: 'Are US hours fine?' },
  ];
  const match = await call('POST', '/api/forms/match', { jobId, fields });
  assert.equal(match.body.fills[0].value, fakeCv.identity.email);
  assert.deepEqual([match.body.open, match.body.unknown], [['k2'], ['k3']]);
  const known = await call('POST', '/api/forms/recognize', {
    fields: [fields[2]],
  });
  assert.equal(known.body.fills[0].value, 'Yes');
  const draft = await call('POST', '/api/forms/draft', {
    jobId,
    questions: [{ key: 'k2', label: 'Why this job?' }],
  });
  assert.deepEqual(draft.body.answers, { k2: 'I enjoy it.' });

  assert.deepEqual(match.body.reusable, ['k3']);
  // Saving from a form adds an answer, or replaces the one to that question.
  const keep = (question: string, answer: string) =>
    call('POST', '/api/forms/answers', { question, answer });
  assert.equal((await keep('Willing to travel?', 'No')).status, 201);
  assert.equal((await keep('Willing to travel? *', 'Yes')).status, 201);
  assert.equal((await keep('Password', 'X1')).status, 400);
  assert.equal((await keep('Willing to travel?', '')).status, 400);
  const custom = (await call('GET', '/api/forms/answers')).body.custom;
  assert.deepEqual(
    custom.map((c: { answer: string }) => c.answer),
    ['Yes', 'Yes'],
  );

  const odd = [{ key: 'k', kind: 'password', label: 'x' }];
  assert.equal(
    (await call('POST', '/api/forms/match', { fields: odd })).status,
    400,
  );
  assert.equal(
    (await call('POST', '/api/forms/match', { jobId: 9999, fields })).status,
    404,
  );
});

test('forms: a page is matched to its own job only', async () => {
  const { insertJob } = await import('../db/repos/jobs.ts');
  const { fakeJob } = await import('../fixtures.ts');
  const add = (sourceId: string, url: string) =>
    insertJob(fakeJob({ sourceId, url, title: sourceId, company: sourceId }))
      .jobId;
  const path = add('path', 'https://jobs.example.com/acme/42?utm_source=x');
  const query = add('query', 'https://www.example.org/viewjob?jk=abc&from=s');
  const find = async (url: string) =>
    (await call('POST', '/api/forms/jobs', { url })).body.jobId;
  assert.equal(await find('https://jobs.example.com/acme/42/apply?x=1'), path);
  assert.equal(await find('https://example.org/viewjob?tk=1&jk=abc'), query);
  // The same page with another job's number is another job.
  assert.equal(await find('https://example.org/viewjob?jk=zzz'), null);
  assert.equal(await find('https://nowhere.example/'), null);
  assert.equal(await find('about:blank'), null);
});

test('jobs from a link: pasted text is read, saved whatever the filters say, and rated', async () => {
  const url = 'https://jobs.greenhouse.io/green/jobs/77?utm_source=mail';
  const filler = 'You will look after plants all day. '.repeat(6);
  const text = `Menu Home\nWe look for a gardener today. ${filler}\nWe offer good pay and free plants.\nCookie notice`;
  const read = await call('POST', '/api/jobs/read', { url, text });
  assert.equal(read.status, 200);
  assert.equal(read.body.known, null);
  const { draft } = read.body;
  assert.equal(draft.title, 'Gardener');
  assert.match(draft.description, /^We look for[\s\S]*free plants\.$/);

  // Nothing was saved yet.
  const before = await call('POST', '/api/jobs/read', { url, text });
  assert.equal(before.body.known, null);

  const added = await call('POST', '/api/jobs', {
    ...draft,
    title: 'Head Gardener',
  });
  assert.equal(added.status, 201);
  assert.equal(added.body.state, 'new');
  assert.equal(added.body.rated, true);
  const saved = (await call('GET', `/api/jobs/${added.body.jobId}`)).body;
  assert.equal(saved.job.title, 'Head Gardener');
  assert.equal(saved.status.status, 'interested');
  assert.equal(saved.scores.length, 1);
  assert.equal(saved.job.apply.system, 'Greenhouse');

  // The same page again, with other tracking, is recognized.
  const again = await call('POST', '/api/jobs/read', {
    url: 'http://www.jobs.greenhouse.io/green/jobs/77/?utm_source=chat#apply',
  });
  assert.equal(again.body.known.jobId, added.body.jobId);
  assert.equal(again.body.known.title, 'Head Gardener');

  // Another site, same text: pointed out, not blocked.
  const copy = await call('POST', '/api/jobs/read', {
    url: 'https://other.example/job/1',
    text: text.replaceAll('plants all day', 'plants, trees and roses all day'),
  });
  assert.ok(copy.body.draft);

  const wall = await call('POST', '/api/jobs/read', {
    url: 'https://other.example/job/2',
    text: 'Sign in to continue',
  });
  assert.equal(wall.body.draft, null);
  assert.ok(wall.body.problem);

  for (const bad of ['nonsense', 'javascript:alert(1)', 'file:///etc/x', '']) {
    const res = await call('POST', '/api/jobs/read', { url: bad });
    assert.equal(res.status, 400, bad);
  }
  for (const bad of [
    { ...draft, title: '' },
    { ...draft, workMode: 'moon' },
    { ...draft, datePosted: '3 days ago' },
    { ...draft, directUrl: 'javascript:alert(1)' },
  ]) {
    assert.equal((await call('POST', '/api/jobs', bad)).status, 400);
  }
});

test('jobs from a link: the page is fetched first, then opened in the browser', async () => {
  const { readJobLink } = await import('../runs/add-job.ts');
  const page = (title: string) =>
    `<html><script type="application/ld+json">${JSON.stringify({
      '@type': 'JobPosting',
      title,
      description: `<p>${'Work with people and code. '.repeat(8)}</p>`,
      validThrough: '2020-01-01',
    })}</script></html>`;
  const opened: string[] = [];
  const result = await readJobLink({ url: 'https://careers.example/a' }, null, {
    fetchPage: async () => {
      opened.push('fetch');
      throw new Error('HTTP 403');
    },
    renderPage: async (url) => {
      opened.push('browser');
      return { html: page('Frontend Developer'), url };
    },
  });
  assert.deepEqual(opened, ['fetch', 'browser']);
  assert.equal(result.draft?.title, 'Frontend Developer');
  assert.match(result.warnings.join(' '), /closed on 2020-01-01/);

  const blocked = await readJobLink(
    { url: 'https://careers.example/b' },
    null,
    {
      fetchPage: async (url) => ({ html: '<p>Just a moment</p>', url }),
      renderPage: async (url) => ({ html: '<p>Just a moment</p>', url }),
    },
  );
  assert.equal(blocked.draft, null);
  assert.match(blocked.problem ?? '', /paste it here/);
});

test('profile builder: material is read, contact details stay private unless allowed', async () => {
  const model = await call('POST', '/api/models', {
    baseUrl: `http://127.0.0.1:${LLM_PORT}/v1`,
    model: 'builder-model',
  });
  assert.equal(model.body.images, null);
  // The chat runs on the writing model when there is one.
  const before = (await call('GET', '/api/settings')).body.llm.slots;
  await call('PUT', '/api/settings', {
    llm: { slots: { strong: model.body.id } },
  });
  assert.equal(
    (await call('GET', '/api/settings')).body.privacy.shareContactDetails,
    false,
  );

  const read = await call('POST', '/api/profile/material', {
    kind: 'text',
    name: 'Old CV',
    text: 'Ana Example, ana@example.com, +54 9 351 555-0101. Tester at Acme since 2021.',
  });
  assert.equal(read.status, 200);
  assert.equal(read.body.problem, null);
  assert.equal(
    (await call('POST', '/api/profile/material', { kind: 'audio' })).status,
    400,
  );

  // Without a model in the app: the same request as a prompt to copy into an online chat, and its answer pasted back.
  const copied = await call('POST', '/api/profile/build/prompt', {
    materials: [read.body],
  });
  assert.equal(copied.status, 200);
  assert.match(copied.body.prompt, /master profile/);
  assert.match(copied.body.prompt, /Tester at Acme/);
  assert.ok(!copied.body.prompt.includes('ana@example.com'));
  assert.deepEqual(copied.body.contacts.emails, ['ana@example.com']);
  const pasted = await call('POST', '/api/profile/build/answer', {
    contacts: copied.body.contacts,
    answer:
      'Here it is:\n```json\n' +
      JSON.stringify({
        profile: {
          identity: {
            name: 'Ana Example',
            location: 'Córdoba, Argentina',
            headline: 'QA tester',
            email: '',
            phone: '',
          },
          experience: [
            {
              type: 'employment',
              organization: 'Acme',
              role: 'Tester',
              startDate: '2021',
              endDate: null,
              description: ['Tested the web app'],
            },
          ],
          education: [],
          skills: [{ category: 'Testing', items: ['Manual testing'] }],
          languages: [{ language: 'Spanish', level: 'Native' }],
        },
        reply: 'Done.',
      }) +
      '\n```',
  });
  assert.equal(pasted.status, 200);
  assert.equal(pasted.body.draft.identity.email, 'ana@example.com');
  assert.equal(pasted.body.draft.experience[0].organization, 'Acme');
  assert.equal(
    (
      await call('POST', '/api/profile/build/answer', {
        answer: 'Sorry, I cannot help with that request.',
      })
    ).status,
    400,
  );

  const built = await call('POST', '/api/profile/build', {
    draft: null,
    materials: [read.body],
    messages: [],
  });
  assert.equal(built.status, 200);
  assert.ok(!built.body.reply.includes('ana@example.com'));
  assert.ok(!built.body.reply.includes('555-0101'));
  assert.match(built.body.reply, /\[email\]/);
  assert.equal(built.body.draft.identity.email, 'ana@example.com');
  assert.equal(built.body.draft.identity.phone, '+54 9 351 555-0101');
  assert.deepEqual(built.body.issues, []);
  // The draft is good enough to save as it is.
  assert.equal(
    (await call('PUT', '/api/profile', built.body.draft)).status,
    200,
  );

  // Saying what job you want in the chat drafts a target, saved only when asked.
  assert.deepEqual(built.body.targets, []);
  const wanted = await call('POST', '/api/profile/build', {
    draft: built.body.draft,
    materials: [],
    messages: [{ role: 'user', content: 'I am looking for frontend work' }],
  });
  assert.equal(wanted.status, 200);
  assert.equal(wanted.body.targetsProblem, null);
  assert.equal(wanted.body.jobsWanted, undefined);
  assert.deepEqual(
    wanted.body.targets.map((t: { name: string; description: string }) => [
      t.name,
      t.description,
    ]),
    [['Frontend Developer', 'Frontend developer with React, mid level']],
  );
  assert.deepEqual(wanted.body.targets[0].queries, [
    'frontend developer',
    'react developer',
  ]);

  // Asking the chat to change a saved search works it out without saving it.
  const tester = await call('POST', '/api/targets', {
    name: 'Chat Tester',
    searchTerms: ['tester'],
    queries: ['tester'],
    remoteRegions: ['Argentina'],
  });
  assert.equal(tester.status, 201);
  const changed = await call('POST', '/api/profile/build', {
    draft: built.body.draft,
    materials: [],
    messages: [{ role: 'user', content: 'Change my tester search' }],
  });
  assert.equal(changed.status, 200);
  assert.equal(changed.body.targetChanges, undefined);
  assert.deepEqual(
    changed.body.targetEdits.map((e: { id: string }) => e.id),
    [tester.body.id],
  );
  assert.match(changed.body.reply, /Chat Tester/);
  assert.ok(changed.body.targetEdits[0].changes.length > 0);
  assert.deepEqual(
    (await call('GET', '/api/targets')).body.find(
      (t: { id: string }) => t.id === tester.body.id,
    ).searchTerms,
    ['tester'],
  );
  await call('DELETE', `/api/targets/${tester.body.id}`);

  const picture = await call('POST', '/api/profile/material', {
    kind: 'image',
    name: 'diploma.png',
    type: 'image/png',
    base64: 'iVBORw0KGgo=',
  });
  assert.match(picture.body.image, /^data:image\/png;base64,/);
  const refused = await call('POST', '/api/profile/build', {
    draft: built.body.draft,
    materials: [picture.body],
    messages: [],
  });
  assert.equal(refused.status, 409);
  assert.equal(refused.body.error.code, 'pictures_not_private');

  assert.equal(
    (
      await call('PUT', '/api/settings', {
        privacy: { shareContactDetails: 'yes' },
      })
    ).status,
    400,
  );
  const allowed = await call('PUT', '/api/settings', {
    privacy: { shareContactDetails: true },
  });
  assert.equal(allowed.body.privacy.shareContactDetails, true);
  const shared = await call('POST', '/api/profile/build', {
    draft: built.body.draft,
    materials: [read.body, picture.body],
    messages: [{ role: 'user', content: 'Add this' }],
  });
  assert.equal(shared.status, 200);
  assert.ok(shared.body.reply.includes('ana@example.com'));
  assert.ok(shared.body.reply.includes('image_url'));
  // The first picture that goes through is remembered for the model.
  assert.equal(
    (await call('GET', '/api/settings')).body.llm.models.find(
      (m: { id: string }) => m.id === model.body.id,
    ).images,
    true,
  );

  assert.equal(
    (
      await call('POST', '/api/profile/build', {
        draft: null,
        materials: [],
        messages: [],
      })
    ).status,
    400,
  );
  await call('PUT', '/api/settings', {
    privacy: { shareContactDetails: false },
    llm: { slots: { strong: before.strong } },
  });
});

test('interview practice: answers, follow-up, review, another try, kept answer', async () => {
  const url = `/api/jobs/${jobId}/interviews`;
  const options = { kind: 'hr', count: 5, language: 'en' };
  assert.equal((await call('POST', url, { kind: 'x' })).status, 400);
  assert.equal((await call('POST', url, { ...options, count: 7 })).status, 400);
  const started = await call('POST', url, options);
  assert.equal(started.status, 201);
  assert.equal(started.body.questions.length, 5);
  assert.equal(started.body.current, 0);

  const path = `/api/interviews/${started.body.id}`;
  const answer = (index: number, text: string) =>
    call('POST', `${path}/answers`, { index, answer: text });
  const skip = (index: number) =>
    call('POST', `${path}/answers`, { index, skip: true });
  assert.equal(
    (await call('POST', `${path}/finish`)).body.error.code,
    'nothing_answered',
  );

  // A vague answer gets one follow-up, and only one.
  const first = await answer(0, 'this is so vague');
  assert.equal(first.body.current, 0);
  assert.equal(first.body.questions[0].followUp.question, 'Such as?');
  assert.equal((await answer(0, 'still so vague')).body.current, 1);
  assert.equal((await answer(0, 'late')).body.error.code, 'already_answered');
  assert.equal((await answer(1, '  ')).status, 400);
  // The interview goes on when the follow-up fails, and the answer is kept.
  const second = await answer(1, 'BREAK');
  assert.equal(second.body.current, 2);
  assert.equal(second.body.questions[1].answer, 'BREAK');
  assert.equal((await skip(2)).body.current, 3);
  // Skipping a follow-up keeps the answer.
  await answer(3, 'so vague again');
  const skipped = await skip(3);
  assert.equal(skipped.body.current, 4);
  assert.equal(skipped.body.questions[3].answer, 'so vague again');

  const done = await call('POST', `${path}/finish`);
  assert.equal(done.status, 200);
  assert.equal(done.body.current, null);
  assert.deepEqual(done.body.review, {
    workOn: ['a', 'b', 'c'],
    gaps: [{ gap: 'x', say: 'y' }],
  });
  assert.ok(done.body.questions[0].review.better.includes('still so vague'));
  assert.equal(done.body.questions[1].review, null);
  assert.equal(done.body.questions[4].skipped, true);
  assert.equal((await answer(4, 'x')).body.error.code, 'interview_finished');

  const kept = await call('PUT', `${path}/kept`, { index: 0, text: 'mine' });
  assert.equal(kept.body.questions[0].kept, 'mine');
  // A try that cannot be reviewed changes nothing.
  const failed = await call('POST', `${path}/retry`, {
    index: 0,
    answer: 'UNREADABLE',
  });
  assert.equal(failed.body.error.code, 'llm_bad_output');
  const retried = await call('POST', `${path}/retry`, {
    index: 0,
    answer: 'now concrete',
  });
  assert.equal(retried.body.questions[0].answer, 'now concrete');
  assert.equal(retried.body.questions[0].followUp, null);
  assert.equal(retried.body.questions[0].kept, 'mine');

  const listed = await call('GET', url);
  assert.equal(listed.body[0].answered, 3);
  assert.equal(listed.body[0].kept, 1);
  assert.equal((await call('DELETE', path)).status, 204);
  assert.equal((await call('GET', path)).status, 404);
});
