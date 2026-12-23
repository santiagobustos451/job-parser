import { crc32, deflateSync } from 'node:zlib';
import { ApiError } from '../api/errors.ts';
import {
  getLlmSlots,
  listModels,
  newModelId,
  saveModels,
  setLlmSlots,
  setModelImages,
} from '../db/repos/settings.ts';
import { hasRunningSearch } from '../db/repos/searches.ts';
import { modelLabel } from '../llm/label.ts';
import { OpenAICompatibleProvider } from '../llm/openai.ts';
import type { ClaudeModel } from '../llm/claude-code.ts';
import type { LlmConfig, LlmModel, LlmSlots } from '../types/settings.ts';

type Obj = Record<string, unknown>;

function asObject(value: unknown, what: string): Obj {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ApiError(400, 'invalid_body', `${what} must be a JSON object`);
  }
  return value as Obj;
}

function text(o: Obj, field: string): string | undefined {
  const value = o[field];
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    throw new ApiError(400, 'invalid_model', `"${field}" must be a string`);
  }
  return value.trim();
}

/** Merges a request body over `current` (or builds a new config) and validates it. */
function parseConfig(value: unknown, current: LlmConfig | null): LlmConfig {
  const o = asObject(value, 'Body');
  const baseUrl =
    text(o, 'baseUrl') || current?.baseUrl || 'https://api.openai.com/v1';
  const model = text(o, 'model') ?? current?.model ?? '';
  const apiKey = text(o, 'apiKey') || current?.apiKey || '';
  if (!/^https?:\/\//.test(baseUrl)) {
    throw new ApiError(
      400,
      'invalid_model',
      '"baseUrl" must start with http:// or https://',
    );
  }
  if (!model) {
    throw new ApiError(400, 'invalid_model', '"model" is required');
  }
  return { baseUrl: baseUrl.replace(/\/+$/, ''), model, apiKey };
}

function assertUniqueLabel(config: LlmConfig, exceptId?: string): void {
  const label = modelLabel(config.baseUrl, config.model);
  if (listModels().some((m) => m.id !== exceptId && m.label === label)) {
    throw new ApiError(
      409,
      'model_exists',
      `"${label}" is already saved. Edit it to change its key.`,
    );
  }
}

export function findModel(id: string): LlmModel {
  const model = listModels().find((m) => m.id === id);
  if (!model) {
    throw new ApiError(404, 'model_not_found', `Model "${id}" not found`);
  }
  return model;
}

export function addModel(value: unknown): LlmModel {
  const config = parseConfig(value, null);
  assertUniqueLabel(config);
  const models = listModels();
  const id = newModelId(models, config);
  saveModels([...models, { id, ...config }]);
  return findModel(id);
}

export function updateModel(id: string, value: unknown): LlmModel {
  const current = findModel(id);
  const config = parseConfig(value, current);
  assertUniqueLabel(config, id);
  saveModels(listModels().map((m) => (m.id === id ? { id, ...config } : m)));
  return findModel(id);
}

/** Removing a model empties any slot that used it. Not while a search is running. */
export function removeModel(id: string): void {
  findModel(id);
  if (hasRunningSearch()) {
    throw new ApiError(
      409,
      'search_running',
      'Wait for the running search to finish before removing a model',
    );
  }
  saveModels(listModels().filter((m) => m.id !== id));
}

/** Validates and saves `llm.slots`. Each given slot must be an existing model id or null. */
export function applySlots(value: unknown): void {
  const o = asObject(value, '"llm.slots"');
  const next: LlmSlots = { ...getLlmSlots() };
  const ids = new Set(listModels().map((m) => m.id));
  for (const slot of ['cheap', 'strong'] as const) {
    const given = o[slot];
    if (given === undefined) continue;
    if (given !== null && (typeof given !== 'string' || !ids.has(given))) {
      throw new ApiError(
        400,
        'invalid_settings',
        `llm.slots.${slot} must be the id of a saved model, or null`,
      );
    }
    next[slot] = given;
  }
  setLlmSlots(next);
}

/** The Claude Code bridge's address, as the pages save it. */
const BRIDGE = 'http://127.0.0.1:3099/v1';
const isBridge = (url: string) =>
  /^http:\/\/(127\.0\.0\.1|localhost):3099(\/|$)/.test(url);

/** What each job uses now, for choosing a Claude model: `claude` is null when it is another company's. */
export function claudeInUse() {
  const slots = getLlmSlots();
  const models = listModels();
  const used = (id: string | null) => {
    const model = models.find((m) => m.id === id);
    return model
      ? {
          claude: isBridge(model.baseUrl) ? model.model : null,
          label: model.label,
        }
      : null;
  };
  return { everyday: used(slots.cheap), writing: used(slots.strong) };
}

/** Puts Claude models to work, saving those not in the library yet: `{everyday?, writing?}`, names from `offered`. */
export function chooseClaude(value: unknown, offered: ClaudeModel[]): void {
  const o = asObject(value, 'Body');
  const chosen = (['everyday', 'writing'] as const)
    .filter((job) => o[job] !== undefined)
    .map((job) => {
      const name = text(o, job);
      if (!offered.some((m) => m.id === name)) {
        throw new ApiError(
          400,
          'invalid_model',
          `"${job}" must be one of the models Claude Code offers`,
        );
      }
      return { job, name };
    });
  const slots: Partial<LlmSlots> = {};
  for (const { job, name } of chosen) {
    let model = listModels().find(
      (m) => isBridge(m.baseUrl) && m.model === name,
    );
    if (!model) {
      model = addModel({ baseUrl: BRIDGE, model: name });
      setModelImages(model.id, true); // Every Claude model reads pictures.
    }
    slots[job === 'everyday' ? 'cheap' : 'strong'] = model.id;
  }
  applySlots(slots);
}

/** A plain red square as a PNG data URL: enough to see whether a model reads pictures. */
export function redSquare(size = 32): string {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8 bits, RGB
  const row = Buffer.concat([
    Buffer.from([0]),
    Buffer.alloc(size * 3, Buffer.from([255, 0, 0])),
  ]);
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(Array(size).fill(row)))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  return `data:image/png;base64,${png.toString('base64')}`;
}

/**
 * One tiny completion, so the user can check address, model and key, and one
 * with a picture, to learn whether the model reads them.
 */
export async function testModel(
  id: string,
): Promise<{ ok: true; label: string; ms: number; images: boolean | null }> {
  const model = findModel(id);
  const provider = new OpenAICompatibleProvider(model);
  const started = Date.now();
  try {
    await provider.complete([
      { role: 'user', content: 'Reply with the single word OK.' },
    ]);
  } catch (error) {
    throw new ApiError(
      502,
      'llm_failed',
      error instanceof Error ? error.message : 'LLM request failed',
    );
  }
  const ms = Date.now() - started;
  let images: boolean | null = model.images;
  try {
    const seen = await provider.complete([
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: 'What colour is this square? Answer with one word in English.',
          },
          { type: 'image_url', image_url: { url: redSquare() } },
        ],
      },
    ]);
    // A model that ignores the picture cannot name its colour.
    images = /\bred\b/i.test(seen.content ?? '');
  } catch (error) {
    // Refusing the request means no pictures; anything else leaves it unknown.
    if (/\((400|404|415|422)\)/.test(String(error))) images = false;
  }
  if (images !== null && images !== model.images) setModelImages(id, images);
  return { ok: true, label: model.label, ms, images };
}
