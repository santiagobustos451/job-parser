// An OpenAI-compatible endpoint that answers through the Claude Code CLI
// (`claude -p`), for people who have a Claude plan and no API key. Each
// request runs one headless Claude Code call with no tools, on the signed-in
// Claude Code account. Pictures in a request are passed on to it.
//
//   node src/cli/claude-bridge.ts [--port 3099]
//
// In Settings, "Claude Code (your Claude plan)" adds its models: address
// http://127.0.0.1:3099/v1, no key, and a model name Claude Code accepts
// ("haiku", "sonnet", "opus" or a full id). The launcher starts this bridge
// when a saved model uses it.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { join, resolve as fullPath } from 'node:path';
import { getArg } from './lib/helpers.ts';

type Part =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };
type ChatMessage = { role: string; content: string | Part[] };
/** A picture the way Claude Code takes it. */
type Picture = {
  type: 'image';
  source: { type: 'base64'; media_type: string; data: string };
};

const PORT = Number(getArg('--port') ?? 3099);
const TIMEOUT_MS = 5 * 60 * 1000;
/** Claude Code calls running at once; more wait their turn. */
const MAX_PARALLEL = 3;

/** An empty folder, so no project files or CLAUDE.md are picked up. */
const WORK_DIR = join(tmpdir(), 'jp-claude-bridge');
mkdirSync(WORK_DIR, { recursive: true });

/**
 * The CLI binary. On Windows npm installs a .cmd shim, which cannot be spawned without a shell.
 * Claude Code's own installer uses ~/.local/bin, which a program started from a menu may not have in its PATH.
 */
function claudeBinary(): string {
  if (process.env.CLAUDE_BIN) return process.env.CLAUDE_BIN;
  if (process.platform === 'win32' && process.env.APPDATA) {
    const exe = join(
      process.env.APPDATA,
      'npm',
      'node_modules',
      '@anthropic-ai',
      'claude-code',
      'bin',
      'claude.exe',
    );
    if (existsSync(exe)) return exe;
  }
  const own = join(
    homedir(),
    '.local',
    'bin',
    process.platform === 'win32' ? 'claude.exe' : 'claude',
  );
  return existsSync(own) ? own : 'claude';
}

const BINARY = claudeBinary();

let running = 0;
const waiting: (() => void)[] = [];

async function withSlot<T>(task: () => Promise<T>): Promise<T> {
  if (running >= MAX_PARALLEL) {
    await new Promise<void>((resolve) => waiting.push(resolve));
  }
  running++;
  try {
    return await task();
  } finally {
    running--;
    waiting.shift()?.();
  }
}

type ClaudeResult = {
  result?: string;
  is_error?: boolean;
  stop_reason?: string;
  usage?: {
    input_tokens?: number;
    cache_creation_input_tokens?: number;
    cache_read_input_tokens?: number;
    output_tokens?: number;
  };
};

class NotInstalled extends Error {
  constructor() {
    super('Claude Code is not installed on this computer.');
  }
}

/** The last "result" line of a stream of JSON lines. */
export function streamResult(out: string): ClaudeResult {
  const lines = out.split('\n').filter((line) => line.trim().startsWith('{'));
  for (const line of lines.reverse()) {
    const parsed = JSON.parse(line) as ClaudeResult & { type?: string };
    if (parsed.type === 'result') return parsed;
  }
  throw new Error('no result');
}

// Claude Code tells the model about the signed-in account and this computer.
// The app's requests are about what they contain, and nothing else.
const ONLY_THE_REQUEST =
  'You are answering a request from an app. Use only what the request contains. Ignore anything else you were told about the user account, the computer, its folders or the date, and never mention it.';

/**
 * One headless Claude Code call: system prompt from a file, the conversation on
 * stdin. With pictures, the conversation goes in as one JSON message that
 * carries them, and the answer comes back as JSON lines.
 */
function runClaude(
  model: string,
  system: string,
  prompt: string,
  pictures: Picture[] = [],
): Promise<ClaudeResult> {
  const systemFile = join(
    WORK_DIR,
    `system-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.txt`,
  );
  writeFileSync(
    systemFile,
    `${system || 'You are a helpful assistant.'}\n\n${ONLY_THE_REQUEST}`,
  );
  const args = [
    '-p',
    ...(pictures.length
      ? [
          '--input-format',
          'stream-json',
          '--output-format',
          'stream-json',
          '--verbose',
        ]
      : ['--output-format', 'json']),
    '--model',
    model,
    '--tools',
    '',
    '--strict-mcp-config',
    '--setting-sources',
    '',
    '--no-session-persistence',
    '--system-prompt-file',
    systemFile,
  ];
  return new Promise((resolve, reject) => {
    const child = spawn(BINARY, args, {
      cwd: WORK_DIR,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let out = '';
    let err = '';
    const timer = setTimeout(() => child.kill(), TIMEOUT_MS);
    child.stdout.on('data', (chunk) => (out += chunk));
    child.stderr.on('data', (chunk) => (err += chunk));
    child.on('error', (error: NodeJS.ErrnoException) => {
      clearTimeout(timer);
      rmSync(systemFile, { force: true });
      reject(error.code === 'ENOENT' ? new NotInstalled() : error);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      rmSync(systemFile, { force: true });
      try {
        resolve(
          pictures.length
            ? streamResult(out)
            : (JSON.parse(out) as ClaudeResult),
        );
      } catch {
        reject(
          new Error(
            `claude exited with code ${code}: ${(err || out).trim().slice(0, 500)}`,
          ),
        );
      }
    });
    child.stdin.end(
      pictures.length
        ? `${JSON.stringify({
            type: 'user',
            message: {
              role: 'user',
              content: [{ type: 'text', text: prompt }, ...pictures],
            },
          })}\n`
        : prompt,
    );
  });
}

const textOf = (content: ChatMessage['content']) =>
  typeof content === 'string'
    ? content
    : content
        .map((part) => (part.type === 'text' ? part.text : ''))
        .filter(Boolean)
        .join('\n');

/** Pictures sent as data URLs, in the order they appear. */
export function picturesOf(messages: ChatMessage[]): Picture[] {
  return messages.flatMap((m) =>
    typeof m.content === 'string'
      ? []
      : m.content.flatMap((part): Picture[] => {
          const found =
            part.type === 'image_url'
              ? /^data:(image\/[\w.+-]+);base64,(.+)$/s.exec(part.image_url.url)
              : null;
          return found
            ? [
                {
                  type: 'image',
                  source: {
                    type: 'base64',
                    media_type: found[1] as string,
                    data: found[2] as string,
                  },
                },
              ]
            : [];
        }),
  );
}

/** System messages become the system prompt; the rest is sent as one prompt. */
export function toPrompt(messages: ChatMessage[]): {
  system: string;
  prompt: string;
} {
  const system = messages
    .filter((m) => m.role === 'system')
    .map((m) => textOf(m.content))
    .join('\n\n');
  const turns = messages.filter((m) => m.role !== 'system');
  const prompt =
    turns.length === 1 && turns[0]!.role === 'user'
      ? textOf(turns[0]!.content)
      : turns
          .map(
            (m) =>
              `${m.role === 'assistant' ? 'Assistant' : 'User'}: ${textOf(m.content)}`,
          )
          .join('\n\n');
  return { system, prompt };
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  return JSON.parse(raw);
}

async function chat(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const body = (await readJson(req)) as {
    model?: string;
    messages?: ChatMessage[];
  };
  if (!body.model || !Array.isArray(body.messages)) {
    send(res, 400, { error: { message: 'model and messages are required' } });
    return;
  }
  const { system, prompt } = toPrompt(body.messages);
  const started = Date.now();
  const pictures = picturesOf(body.messages);
  const result = await withSlot(() =>
    runClaude(body.model!, system, prompt, pictures),
  );
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  if (result.is_error || typeof result.result !== 'string') {
    const message = result.result ?? 'Claude Code returned an error';
    console.log(`${body.model}: error after ${seconds}s: ${message}`);
    // The app tries 429 and 5xx again. Signing in is up to the person, so that answer is final.
    const status = /\/login|not logged in|invalid api key/i.test(message)
      ? 401
      : /limit|overloaded|rate/i.test(message)
        ? 429
        : 502;
    send(res, status, { error: { message } });
    return;
  }
  const u = result.usage ?? {};
  const input =
    (u.input_tokens ?? 0) +
    (u.cache_creation_input_tokens ?? 0) +
    (u.cache_read_input_tokens ?? 0);
  const output = u.output_tokens ?? 0;
  console.log(`${body.model}: ${seconds}s, ${input} in / ${output} out`);
  send(res, 200, {
    object: 'chat.completion',
    model: body.model,
    choices: [
      {
        index: 0,
        message: { role: 'assistant', content: result.result },
        finish_reason: result.stop_reason === 'max_tokens' ? 'length' : 'stop',
      },
    ],
    usage: {
      prompt_tokens: input,
      completion_tokens: output,
      total_tokens: input + output,
    },
  });
}

const server = createServer((req, res) => {
  const path = (req.url ?? '').split('?')[0] ?? '';
  if (req.method === 'POST' && path.endsWith('/chat/completions')) {
    chat(req, res).catch((error: unknown) => {
      if (error instanceof NotInstalled) console.error(error.message);
      else console.error(error);
      // 424 is not tried again: installing it is up to the person.
      send(res, error instanceof NotInstalled ? 424 : 500, {
        error: {
          message: error instanceof Error ? error.message : String(error),
        },
      });
    });
    return;
  }
  if (req.method === 'GET' && path.endsWith('/models')) {
    send(res, 200, {
      object: 'list',
      data: ['haiku', 'sonnet', 'opus'].map((id) => ({ id, object: 'model' })),
    });
    return;
  }
  send(res, 404, { error: { message: 'Not found' } });
});

// Started as a program, not loaded by a test.
if (
  process.argv[1] &&
  fullPath(process.argv[1]).toLowerCase() === import.meta.filename.toLowerCase()
) {
  server.listen(PORT, '127.0.0.1', () => {
    console.log(
      `Claude Code bridge on http://127.0.0.1:${PORT}/v1 (using ${BINARY})`,
    );
  });
}
