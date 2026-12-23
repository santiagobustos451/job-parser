import assert from 'node:assert/strict';
import { request } from 'node:http';
import type { Server } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

process.env.JOB_PARSER_DB = join(
  mkdtempSync(join(tmpdir(), 'jp-test-')),
  'test.db',
);

const PORT = 39_000 + Math.floor(Math.random() * 500);
let server: Server;
let network: typeof import('./network.ts');

type Reply = {
  status: number;
  body: any;
  text: string;
  cookie: string | null;
};

function call(
  method: string,
  path: string,
  options: {
    body?: unknown;
    cookie?: string;
    headers?: Record<string, string>;
  } = {},
): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string> = { ...options.headers };
    if (options.cookie) headers.Cookie = options.cookie;
    if (options.body !== undefined)
      headers['Content-Type'] = 'application/json';
    const req = request(
      { host: '127.0.0.1', port: PORT, method, path, headers },
      (res) => {
        let text = '';
        res.on('data', (c) => (text += c));
        res.on('end', () => {
          let body = null;
          try {
            body = JSON.parse(text);
          } catch {
            // A page, not JSON.
          }
          const set = res.headers['set-cookie']?.[0] ?? null;
          resolve({
            status: res.statusCode ?? 0,
            body,
            text,
            cookie: set ? set.split(';')[0]! : null,
          });
        });
      },
    );
    req.on('error', reject);
    if (options.body !== undefined) req.write(JSON.stringify(options.body));
    req.end();
  });
}

before(async () => {
  const { runMigrations } = await import('../db/migrate.ts');
  const { DB_PATH } = await import('../db/client.ts');
  await runMigrations(DB_PATH);
  network = await import('./network.ts');
  const { createApiServer } = await import('./server.ts');
  server = createApiServer({ port: PORT, allowedOrigins: [], network: true });
  await new Promise<void>((r) => server.listen(PORT, '127.0.0.1', r));
});

after(async () => {
  server.closeAllConnections();
  server.close();
  (await import('../db/client.ts')).close();
});

test('pages are served to anyone, pointed at the same address; nothing outside the pages', async () => {
  const page = await call('GET', '/');
  assert.equal(page.status, 200);
  assert.match(page.text, /<html/i);
  const config = await call('GET', '/config.js');
  assert.equal(config.text.trim(), "export const API_BASE = '';");
  for (const path of [
    '/%2e%2e%2fbackend%2fpackage.json',
    '/serve.js',
    '/package.json',
  ]) {
    assert.equal((await call('GET', path)).status, 404, path);
  }
});

test('other host names and other sites are refused', async () => {
  const host = await call('GET', '/', {
    headers: { Host: `evil.example:${PORT}` },
  });
  assert.equal(host.status, 403);
  const origin = await call('GET', '/api/health', {
    headers: { Origin: 'http://evil.example' },
  });
  assert.equal(origin.status, 403);
});

test('the API needs pairing; a paired device gets in, but not to the computer-only settings', async () => {
  const before = await call('GET', '/api/health');
  assert.equal(before.status, 401);
  assert.equal(before.body.error.code, 'network_sign_in');

  const wrong = await call('POST', '/api/network/pair', {
    body: { code: 'AAAA-AAAA' },
  });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.cookie, null);

  const code = network.pairingCode();
  const paired = await call('POST', '/api/network/pair', {
    body: { code: code.toLowerCase().replace('-', ' ') },
    headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0' },
  });
  assert.equal(paired.status, 200);
  assert.ok(paired.cookie);
  const cookie = paired.cookie!;

  assert.equal((await call('GET', '/api/health', { cookie })).status, 200);
  const settings = await call('GET', '/api/settings', { cookie });
  assert.equal(settings.body.network.code, null);
  assert.equal(settings.body.network.here, false);
  assert.deepEqual(
    settings.body.network.devices.map((d: { label: string }) => d.label),
    ['Android · Chrome'],
  );

  for (const [method, path, body] of [
    ['PUT', '/api/settings', { network: { enabled: false } }],
    ['PUT', '/api/settings', { backup: { folder: join(tmpdir(), 'x') } }],
    ['PUT', '/api/settings', { browser: { executablePath: '/bin/sh' } }],
    ['PUT', '/api/claude-code', { path: '/bin/sh' }],
    ['POST', '/api/network/reset', undefined],
  ] as const) {
    const refused = await call(method, path, { cookie, body });
    assert.equal(refused.status, 403, `${method} ${path}`);
    assert.equal(refused.body.error.code, 'local_only');
  }

  // A new code signs every device out.
  network.resetPairing();
  assert.equal((await call('GET', '/api/health', { cookie })).status, 401);
});

test('five wrong codes lock pairing for a while', async () => {
  // Later than the wrong code tried above, so it no longer counts.
  const now = Date.now() + 60 * 60_000;
  for (let i = 0; i < 5; i++) {
    assert.throws(() => network.pair('WRONG-ONE', '', now), /not right/);
  }
  assert.throws(() => network.pair(network.pairingCode(), '', now), /Too many/);
  assert.ok(network.pair(network.pairingCode(), '', now + 11 * 60_000));
});
