// TEMPORARY dev tool: an OpenAI-compatible endpoint that answers through the
// Claude Code CLI (`claude -p`), so the app can be tested with a model before
// a real API key is set up. Each request runs one headless Claude Code call
// with no tools, so it uses the signed-in Claude Code account.
//
//   node src/cli/claude-bridge.ts [--port 3099]
//
// Then add a model in Settings with address http://127.0.0.1:3099/v1, no key,
// and a model name Claude Code accepts ("haiku", "sonnet", "opus" or a full id).
// Remove that model when a real one is set up.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getArg } from './lib/helpers.ts';

type ChatMessage = { role: string; content: string };

const PORT = Number(getArg('--port') ?? 3099);
const TIMEOUT_MS = 5 * 60 * 1000;
/** Claude Code calls running at once; more wait their turn. */
const MAX_PARALLEL = 3;

/** An empty folder, so no project files or CLAUDE.md are picked up. */
const WORK_DIR = join(tmpdir(), 'jp-claude-bridge');
mkdirSync(WORK_DIR, { recursive: true });

/** The CLI binary. On Windows npm installs a .cmd shim, which cannot be spawned without a shell. */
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
  return 'claude';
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

/** One headless Claude Code call: system prompt from a file, the conversation on stdin. */
function runClaude(
  model: string,
  system: string,
  prompt: string,
): Promise<ClaudeResult> {
  const systemFile = join(
    WORK_DIR,
    `system-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.txt`,
  );
  writeFileSync(systemFile, system || 'You are a helpful assistant.');
  const args = [
    '-p',
    '--output-format',
    'json',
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
    child.on('error', (error) => {
      clearTimeout(timer);
      rmSync(systemFile, { force: true });
      reject(error);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      rmSync(systemFile, { force: true });
      try {
        resolve(JSON.parse(out) as ClaudeResult);
      } catch {
        reject(
          new Error(
            `claude exited with code ${code}: ${(err || out).trim().slice(0, 500)}`,
          ),
        );
      }
    });
    child.stdin.end(prompt);
  });
}

/** System messages become the system prompt; the rest is sent as one prompt. */
function toPrompt(messages: ChatMessage[]): { system: string; prompt: string } {
  const system = messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n\n');
  const turns = messages.filter((m) => m.role !== 'system');
  const prompt =
    turns.length === 1 && turns[0]!.role === 'user'
      ? turns[0]!.content
      : turns
          .map(
            (m) =>
              `${m.role === 'assistant' ? 'Assistant' : 'User'}: ${m.content}`,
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
  const result = await withSlot(() => runClaude(body.model!, system, prompt));
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  if (result.is_error || typeof result.result !== 'string') {
    const message = result.result ?? 'Claude Code returned an error';
    console.log(`${body.model}: error after ${seconds}s: ${message}`);
    // A usage limit is worth retrying later; anything else is not.
    send(res, /limit|overloaded|rate/i.test(message) ? 429 : 502, {
      error: { message },
    });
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
      console.error(error);
      send(res, 500, {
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

server.listen(PORT, '127.0.0.1', () => {
  console.log(
    `Claude Code bridge on http://127.0.0.1:${PORT}/v1 (using ${BINARY})`,
  );
});
