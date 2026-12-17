// Drafts one application document with a model and saves it. Used by the API and the Telegram bot.
import { insertDocument } from '../db/repos/documents.ts';
import type { StoredDocument } from '../db/repos/documents.ts';
import { getJobStatus, setJobStatus } from '../db/repos/jobs.ts';
import { getFormAnswers } from '../db/repos/settings.ts';
import { buildApplicationMessages } from '../domain/prompts/application.ts';
import type { DraftOptions } from '../domain/prompts/application.ts';
import type { StoredJob } from '../jobs/types.ts';
import type { LLMProvider } from '../llm/provider.ts';
import type { MasterProfile } from '../types/master-profile.ts';

/** Writing for a job says the user wants it: a new or skipped job becomes interested. */
export async function draftDocument(
  cv: MasterProfile,
  job: StoredJob,
  kind: 'resume' | 'cover_letter',
  llm: LLMProvider,
  options: DraftOptions = {},
): Promise<StoredDocument> {
  const what = kind === 'resume' ? 'CV' : 'cover letter';
  const started = Date.now();
  const before = getJobStatus(job.id).status;
  console.log(`Writing a ${what} for "${job.title}"`);
  const { system, user } = buildApplicationMessages(cv, job, kind, {
    euCitizenship: getFormAnswers().euCitizenship,
    ...options,
  });
  const response = await llm.complete([system, user]);
  if (!response.content) {
    throw new Error('The model returned no text');
  }
  console.log(
    `The ${what} is ready (${Math.round((Date.now() - started) / 1000)}s)`,
  );
  const document = insertDocument(job.id, kind, response.content, llm.label);
  // A status the user changed while the model was writing is left as it is.
  const status = getJobStatus(job.id);
  if (status.status === before && (before === 'new' || before === 'skipped')) {
    setJobStatus(job.id, { ...status, status: 'interested' });
  }
  return document;
}
