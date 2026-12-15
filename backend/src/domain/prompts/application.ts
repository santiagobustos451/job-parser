import type { StoredJob } from '../../jobs/types.ts';
import type { MasterProfile } from '../../types/master-profile.ts';
import type { Message } from '../../llm/provider.ts';

export type ApplicationKind = 'resume' | 'cover_letter' | 'both';

const TASKS: Record<ApplicationKind, string> = {
  resume: `Write a tailored resume for this job. Reorder and select the most relevant experience, skills, and projects from the master CV, and phrase them to match the job's priorities.`,
  cover_letter: `Write a concise, specific cover letter (max 300 words) for this job. Connect concrete experience from the master CV to what the job asks for.`,
  both: `Write (1) a tailored resume and (2) a concise cover letter (max 300 words) for this job. Select and reorder the most relevant material from the master CV and phrase it to match the job's priorities.`,
};

const RULES = `Rules:
- Use ONLY facts present in the master CV. Do not invent employers, dates, titles, skills, metrics, or credentials.
- If the job asks for something the CV does not show, do not claim it. Emphasize the closest real experience instead.
- Write in the language of the job posting.
- Output plain text ready to paste into a document, with no commentary before or after.`;

function jobText(job: StoredJob): string {
  const salary =
    job.salary.min !== null || job.salary.max !== null
      ? `\nSalary: ${job.salary.min ?? '?'} - ${job.salary.max ?? '?'} ${job.salary.currency ?? ''} ${job.salary.interval ?? ''}`.trimEnd()
      : '';
  return `Title: ${job.title}
Company: ${job.company ?? 'unknown'}
Location: ${job.location ?? 'unknown'}${job.isRemote ? ' (remote)' : ''}${salary}
URL: ${job.url}

Description:
${job.description}`;
}

/** The (system, user) pair used for both the API call and the exported prompt. */
export function buildApplicationMessages(
  cv: MasterProfile,
  job: StoredJob,
  kind: ApplicationKind,
): { system: Message; user: Message } {
  return {
    system: {
      role: 'system',
      content: `You are an expert career writer. ${TASKS[kind]}\n\n${RULES}`,
    },
    user: {
      role: 'user',
      content: `<master_cv>\n${JSON.stringify(cv, null, 2)}\n</master_cv>\n\n<job>\n${jobText(job)}\n</job>`,
    },
  };
}

function fileOutput(kind: ApplicationKind): string {
  const files =
    kind === 'both'
      ? 'two separate files (the resume and the cover letter)'
      : 'one file';
  return `File output: this replaces the plain-text output rule above. Deliver the result as ${files}, a downloadable .docx (preferred) or .pdf with clean, professional, ATS-friendly formatting. If you cannot create files, fall back to plain text.`;
}

/** One self-contained text to paste into any AI chat. With asFile, asks the model to produce a docx/pdf. */
export function buildApplicationPrompt(
  cv: MasterProfile,
  job: StoredJob,
  kind: ApplicationKind,
  asFile = true,
): string {
  const { system, user } = buildApplicationMessages(cv, job, kind);
  const format = asFile ? `\n\n${fileOutput(kind)}` : '';
  return `${system.content}${format}\n\n${user.content}`;
}
