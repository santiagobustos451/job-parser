import { modelLabel } from './label.ts';
import type { LLMProvider, LLMResponse, Message } from './provider.ts';

export type OpenAIProviderConfig = {
  /** Empty for local servers that need no key. */
  apiKey: string;
  baseUrl: string;
  model: string;
};

const DEFAULT_BASE_URL = 'https://api.openai.com/v1';
const MAX_ATTEMPTS = 5;
const MAX_WAIT_MS = 60_000;

/** Wait suggested by the server: Retry-After header, or "try again in 4.4s / 472ms" in the message. */
function retryDelayMs(
  res: Response,
  message: string | undefined,
  attempt: number,
): number {
  const header = Number(res.headers.get('retry-after'));
  if (Number.isFinite(header) && header > 0) {
    return header * 1000;
  }
  const match = message?.match(/try again in ([\d.]+)(ms|s)/i);
  if (match) {
    const value = Number(match[1]);
    return (match[2]?.toLowerCase() === 'ms' ? value : value * 1000) + 250;
  }
  return 1000 * 2 ** attempt;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type ChatCompletionResponse = {
  choices?: {
    message?: { content?: string | null };
    finish_reason?: string | null;
  }[];
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
  error?: { message?: string };
};

/**
 * Talks to any OpenAI-compatible `/chat/completions` endpoint using fetch.
 */
export class OpenAICompatibleProvider implements LLMProvider {
  private apiKey: string;
  private baseUrl: string;
  readonly model: string;
  readonly label: string;

  constructor(config: OpenAIProviderConfig) {
    if (!config.model) {
      throw new Error('OpenAICompatibleProvider: model is required');
    }

    this.apiKey = config.apiKey;
    this.baseUrl = (config.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.model = config.model;
    this.label = modelLabel(this.baseUrl, config.model);
  }

  async complete(messages: Message[]): Promise<LLMResponse> {
    for (let attempt = 1; ; attempt++) {
      const res = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Local servers (Ollama, llama.cpp, ...) need no key.
          ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
        },
        body: JSON.stringify({ model: this.model, messages }),
      });

      const body = (await res
        .json()
        .catch(() => null)) as ChatCompletionResponse | null;

      if (res.ok && body) {
        return this.toResponse(body);
      }

      const retryable = res.status === 429 || res.status >= 500;
      if (retryable && attempt < MAX_ATTEMPTS) {
        const delay = retryDelayMs(res, body?.error?.message, attempt);
        if (delay <= MAX_WAIT_MS) {
          await sleep(delay);
          continue;
        }
      }

      throw new Error(
        `LLM request failed (${res.status}): ${body?.error?.message ?? res.statusText}`,
      );
    }
  }

  private toResponse(body: ChatCompletionResponse): LLMResponse {
    const choice = body.choices?.[0];

    return {
      content: choice?.message?.content ?? null,
      finishReason: choice?.finish_reason ?? null,
      usage: body.usage
        ? {
            inputTokens: body.usage.prompt_tokens,
            outputTokens: body.usage.completion_tokens,
            totalTokens: body.usage.total_tokens,
          }
        : undefined,
    };
  }
}
