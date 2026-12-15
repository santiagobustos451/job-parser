// Dev-only seed: loads the author's master CV and sample targets into the DB,
// and the cheap LLM from LLM_* env vars if present. Skips anything already set.
//   node --env-file-if-exists=.env src/cli/seed-dev.ts
import { runMigrations } from '../db/migrate.ts';
import { DB_PATH, close } from '../db/client.ts';
import { getProfile, saveProfile } from '../db/repos/profile.ts';
import { getSettings, setLlmSlots } from '../db/repos/settings.ts';
import { addModel } from '../domain/llm-models.ts';
import { createTarget, getTarget } from '../db/repos/targets.ts';
import { profile } from '../data/master-profile.ts';
import { seedTargets } from './seed-dev-data.ts';
import { parseTargetInput } from '../domain/targets.ts';
import { slugify } from '../domain/text.ts';
import { validateMasterProfile } from '../domain/cv/validate.ts';

async function main() {
  await runMigrations(DB_PATH);

  if (!getProfile()) {
    const result = validateMasterProfile(profile);
    if (!result.ok) {
      throw new Error(`Seed CV invalid: ${JSON.stringify(result.errors)}`);
    }
    saveProfile(result.value);
    console.log('Seeded master CV');
  }

  for (const raw of seedTargets) {
    const input = parseTargetInput(raw);
    const id = raw.id ?? slugify(input.name);
    if (!getTarget(id)) {
      createTarget(id, input);
      console.log(`Seeded target ${id}`);
    }
  }

  const { LLM_API_KEY, LLM_MODEL, LLM_BASE_URL } = process.env;
  if (!getSettings().llmCheap && LLM_API_KEY && LLM_MODEL) {
    const model = addModel({
      apiKey: LLM_API_KEY,
      model: LLM_MODEL,
      baseUrl: LLM_BASE_URL || 'https://api.openai.com/v1',
    });
    setLlmSlots({ cheap: model.id, strong: getSettings().llmSlots.strong });
    console.log('Seeded everyday model from env');
  }

  close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
