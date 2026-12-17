// One click for people with a Claude plan: saves the models the Claude Code bridge offers, waits until the
// bridge answers, and only then puts them to work.
import { api } from './api.js';

/** The Claude Code bridge the launcher starts (npm run llm:claude-bridge). */
export const CLAUDE_CODE = 'http://127.0.0.1:3099/v1';

/** Fast for everyday work, stronger for writing. */
const EVERYDAY = 'haiku';
const WRITING = 'sonnet';
/** The launcher notices the saved model and starts the bridge within a few seconds. */
const WAIT_MS = 30_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Why it did not work: 'no-bridge', 'not-installed', 'signed-out', or null for anything else. */
export function claudeProblem(error) {
  const text = String(error?.message ?? '');
  if (/fetch failed/i.test(text)) return 'no-bridge';
  if (/claude code was not found/i.test(text)) return 'not-installed';
  if (/\/login|not logged in|invalid api key|authenticat/i.test(text)) return 'signed-out';
  return null;
}

/** Saves and tests the models, then selects them. Throws what the test said when it fails. */
export async function useClaudePlan() {
  const { llm } = await api.getSettings();
  const saved = async (model) =>
    llm.models.find((m) => m.baseUrl === CLAUDE_CODE && m.model === model) ??
    (await api.addModel({ baseUrl: CLAUDE_CODE, model }));
  const everyday = await saved(EVERYDAY);
  const until = Date.now() + WAIT_MS;
  for (;;) {
    try {
      await api.testModel(everyday.id);
      break;
    } catch (error) {
      if (claudeProblem(error) !== 'no-bridge' || Date.now() > until) throw error;
      await sleep(2000);
    }
  }
  const writing = await saved(WRITING);
  await api.putSettings({
    llm: { slots: { cheap: llm.slots.cheap ?? everyday.id, strong: llm.slots.strong ?? writing.id } },
  });
}
