// Drafts one application document with a model and saves it. Used by the API and the Telegram bot.
import { insertDocument } from '../db/repos/documents.ts';
import type { StoredDocument } from '../db/repos/documents.ts';
import { getFormAnswers } from '../db/repos/settings.ts';
import { buildApplicationMessages } from '../domain/prompts/application.ts';
import type { DraftOptions } from '../domain/prompts/application.ts';
import type { StoredJob } from '../jobs/types.ts';
import type { LLMProvider } from '../llm/provider.ts';
import type { MasterProfile } from '../types/master-profile.ts';

export async function draftDocument(
  cv: MasterProfile,
  job: StoredJob,
  kind: 'resume' | 'cover_letter',
  llm: LLMProvider,
  options: DraftOptions = {},
): Promise<StoredDocument> {
  const { system, user } = buildApplicationMessages(cv, job, kind, {
    euCitizenship: getFormAnswers().euCitizenship,
    ...options,
  });
  const response = await llm.complete([system, user]);
  if (!response.content) {
    throw new Error('The model returned no text');
  }
  return insertDocument(job.id, kind, response.content, llm.label);
}
