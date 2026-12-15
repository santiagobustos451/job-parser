import { ApiError } from '../api/errors.ts';
import {
  getLlmSlots,
  listModels,
  newModelId,
  saveModels,
  setLlmSlots,
} from '../db/repos/settings.ts';
import { hasRunningSearch } from '../db/repos/searches.ts';
import { modelLabel } from '../llm/label.ts';
import { OpenAICompatibleProvider } from '../llm/openai.ts';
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

/** One tiny completion, so the user can check address, model and key. */
export async function testModel(
  id: string,
): Promise<{ ok: true; label: string; ms: number }> {
  const model = findModel(id);
  const started = Date.now();
  try {
    await new OpenAICompatibleProvider(model).complete([
      { role: 'user', content: 'Reply with the single word OK.' },
    ]);
  } catch (error) {
    throw new ApiError(
      502,
      'llm_failed',
      error instanceof Error ? error.message : 'LLM request failed',
    );
  }
  return { ok: true, label: model.label, ms: Date.now() - started };
}
