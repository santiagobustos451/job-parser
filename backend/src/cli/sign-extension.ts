// Signs the browser extension with Mozilla (unlisted: never shown on the add-ons
// site) and saves an installable .xpi in extension/dist/. Asks for the API key
// from https://addons.mozilla.org/developers/addon/api/key/ each time; nothing
// is stored. AMO_JWT_ISSUER / AMO_JWT_SECRET skip the questions. --pack-only
// only writes the unsigned zip (also loadable in Chrome).
import { createHmac, randomUUID } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { crc32, deflateRawSync } from 'node:zlib';

const API = 'https://addons.mozilla.org/api/v5';
const EXT_DIR = join(import.meta.dirname, '..', '..', '..', 'extension');
const SKIP = new Set(['dist', 'README.md']);

type Credentials = { issuer: string; secret: string };

function b64url(data: string | Buffer): string {
  return Buffer.from(data).toString('base64url');
}

/** A short-lived token, made fresh for every request. */
function token({ issuer, secret }: Credentials): string {
  const iat = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64url(
    JSON.stringify({ iss: issuer, jti: randomUUID(), iat, exp: iat + 60 }),
  );
  const sig = createHmac('sha256', secret).update(`${head}.${body}`).digest();
  return `${head}.${body}.${b64url(sig)}`;
}

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIP.has(entry.name)) return [];
    const full = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full) : [full];
  });
}

/** A plain zip (deflate), paths with forward slashes as Mozilla requires. */
function zip(files: { name: string; data: Buffer }[]): Buffer {
  const parts: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const file of files) {
    const name = Buffer.from(file.name, 'utf8');
    const packed = deflateRawSync(file.data);
    const crc = crc32(file.data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt32LE(0x00210000, 10); // 1980-01-01 00:00
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(file.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    parts.push(local, name, packed);

    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);
    entry.writeUInt16LE(20, 6);
    entry.writeUInt16LE(0x0800, 8);
    entry.writeUInt16LE(8, 10);
    entry.writeUInt32LE(0x00210000, 12);
    entry.writeUInt32LE(crc, 16);
    entry.writeUInt32LE(packed.length, 20);
    entry.writeUInt32LE(file.data.length, 24);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(offset, 42);
    central.push(entry, name);
    offset += local.length + name.length + packed.length;
  }
  const dir = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, dir, end]);
}

async function call(
  creds: Credentials,
  method: string,
  path: string,
  body?: FormData | object,
): Promise<{ status: number; data: any }> {
  const form = body instanceof FormData;
  const res = await fetch(path.startsWith('http') ? path : `${API}${path}`, {
    method,
    headers: {
      Authorization: `JWT ${token(creds)}`,
      ...(body && !form ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? (form ? body : JSON.stringify(body)) : undefined,
  });
  const text = await res.text();
  let data: any = text;
  try {
    data = JSON.parse(text);
  } catch {}
  return { status: res.status, data };
}

function fail(step: string, res: { status: number; data: any }): never {
  throw new Error(
    `${step} failed (HTTP ${res.status}): ${typeof res.data === 'string' ? res.data.slice(0, 500) : JSON.stringify(res.data)}`,
  );
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function credentials(): Promise<Credentials> {
  const issuer = process.env.AMO_JWT_ISSUER;
  const secret = process.env.AMO_JWT_SECRET;
  if (issuer && secret) return { issuer, secret };
  // Output goes through a switch so the secret is not echoed while pasted.
  let mute = false;
  const output = new Writable({
    write(chunk, _enc, done) {
      if (!mute) process.stdout.write(chunk);
      done();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  console.log(
    'Paste your Mozilla API key (https://addons.mozilla.org/developers/addon/api/key/).',
  );
  const i = (await rl.question('JWT issuer: ')).trim();
  process.stdout.write('JWT secret (hidden): ');
  mute = true;
  const s = (await rl.question('')).trim();
  mute = false;
  process.stdout.write('\n');
  rl.close();
  if (!i || !s) throw new Error('Both the issuer and the secret are needed');
  return { issuer: i, secret: s };
}

async function main() {
  const manifest = JSON.parse(
    readFileSync(join(EXT_DIR, 'manifest.json'), 'utf8'),
  );
  const id: string = manifest.browser_specific_settings?.gecko?.id;
  const version: string = manifest.version;
  if (!id)
    throw new Error('manifest.json has no browser_specific_settings.gecko.id');

  const files = listFiles(EXT_DIR).map((full) => ({
    name: relative(EXT_DIR, full).split(/[\\/]/).join('/'),
    data: readFileSync(full),
  }));
  const pkg = zip(files);
  console.log(`Packed ${files.length} files, version ${version}.`);

  if (process.argv.includes('--pack-only')) {
    const out = join(EXT_DIR, 'dist', `job-matches-${version}.zip`);
    mkdirSync(join(EXT_DIR, 'dist'), { recursive: true });
    writeFileSync(out, pkg);
    console.log(`Saved ${out} (not signed).`);
    return;
  }

  const creds = await credentials();

  const form = new FormData();
  form.append('channel', 'unlisted');
  form.append(
    'upload',
    new Blob([new Uint8Array(pkg)]),
    `job-matches-${version}.zip`,
  );
  let up = await call(creds, 'POST', '/addons/upload/', form);
  if (up.status >= 300) fail('Upload', up);
  console.log('Uploaded; waiting for Mozilla to check it...');
  for (let i = 0; !up.data.processed; i++) {
    if (i > 100) throw new Error('Mozilla did not finish checking the upload');
    await wait(3000);
    up = await call(creds, 'GET', `/addons/upload/${up.data.uuid}/`);
    if (up.status >= 300) fail('Checking the upload', up);
  }
  if (!up.data.valid) {
    const messages = (up.data.validation?.messages ?? [])
      .filter((m: any) => m.type === 'error')
      .map((m: any) => `- ${m.message} ${m.file ?? ''}`);
    throw new Error(`Mozilla rejected the package:\n${messages.join('\n')}`);
  }

  const guid = encodeURIComponent(id);
  let created = await call(creds, 'POST', `/addons/addon/${guid}/versions/`, {
    upload: up.data.uuid,
  });
  let versionId: number;
  if (created.status === 404) {
    created = await call(creds, 'POST', '/addons/addon/', {
      version: { upload: up.data.uuid },
    });
    if (created.status >= 300) fail('Creating the add-on', created);
    versionId = created.data.latest_unlisted_version?.id;
  } else {
    if (created.status >= 300) fail('Adding the version', created);
    versionId = created.data.id;
  }
  if (!versionId) throw new Error('Mozilla did not return the new version');

  console.log('Waiting for the signature...');
  let file: any = null;
  for (let i = 0; ; i++) {
    if (i > 100) throw new Error('Mozilla did not sign the file in time');
    const v = await call(
      creds,
      'GET',
      `/addons/addon/${guid}/versions/${versionId}/`,
    );
    if (v.status >= 300) fail('Checking the version', v);
    file = v.data.file;
    if (file?.status === 'public' && file.url) break;
    if (file?.status === 'disabled')
      throw new Error('Mozilla refused to sign this version');
    await wait(5000);
  }

  const res = await fetch(file.url, {
    headers: { Authorization: `JWT ${token(creds)}` },
  });
  if (!res.ok)
    throw new Error(`Downloading the signed file failed (HTTP ${res.status})`);
  const out = join(EXT_DIR, 'dist', `job-matches-${version}.xpi`);
  mkdirSync(join(EXT_DIR, 'dist'), { recursive: true });
  writeFileSync(out, Buffer.from(await res.arrayBuffer()));
  console.log(`Signed: ${out}`);
  console.log(
    'Open it in Firefox (drag it onto a window, or File > Open File) and press Add.',
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
