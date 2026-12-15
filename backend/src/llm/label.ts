const PROVIDERS: Record<string, string> = {
  'api.openai.com': 'OpenAI',
  'api.groq.com': 'Groq',
  'openrouter.ai': 'OpenRouter',
  'api.together.xyz': 'Together',
  'api.mistral.ai': 'Mistral',
  'api.deepseek.com': 'DeepSeek',
  'localhost:11434': 'Ollama',
  '127.0.0.1:11434': 'Ollama',
};

/** "Groq / openai/gpt-oss-20b": the provider (or host) and the model name. */
export function modelLabel(baseUrl: string, model: string): string {
  let host = baseUrl;
  try {
    host = new URL(baseUrl).host;
  } catch {
    // Keep the raw text; validation elsewhere rejects bad addresses.
  }
  const provider = PROVIDERS[host] ?? host.replace(/^(www|api)\./, '');
  return `${provider} / ${model}`;
}
