import { ApiError } from '../api/errors.ts';
import { getSettings } from '../db/repos/settings.ts';
import type { LlmModel } from '../types/settings.ts';
import type { LLMProvider } from './provider.ts';
import { OpenAICompatibleProvider } from './openai.ts';

export type LlmSlot = 'cheap' | 'strong';

export function providerFor(model: LlmModel): LLMProvider {
  return new OpenAICompatibleProvider(model);
}

/** Returns null when the slot has no model. */
export function tryGetLLM(slot: LlmSlot): LLMProvider | null {
  const settings = getSettings();
  const model = slot === 'cheap' ? settings.llmCheap : settings.llmStrong;
  return model ? providerFor(model) : null;
}

export function getLLM(slot: LlmSlot): LLMProvider {
  const provider = tryGetLLM(slot);
  if (!provider) {
    throw new ApiError(
      409,
      'llm_not_configured',
      `No ${slot === 'cheap' ? 'everyday' : 'writing'} model is set. Add one in settings first.`,
    );
  }
  return provider;
}
