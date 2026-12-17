// Interview practice for one job: start, answer, finish, try an answer again. Every answer is saved
// before a model is asked anything, so a failed call or a closed page loses nothing.
import { ApiError } from '../api/errors.ts';
import {
  getInterview,
  insertInterview,
  saveQuestions,
  saveReview,
} from '../db/repos/interviews.ts';
import type { Interview } from '../db/repos/interviews.ts';
import { getJob } from '../db/repos/jobs.ts';
import { getProfile } from '../db/repos/profile.ts';
import { cvSummary } from '../domain/cv/summary.ts';
import {
  currentQuestion,
  followUpMessages,
  INTERVIEW_KINDS,
  INTERVIEW_LANGUAGES,
  questionMessages,
  readFollowUp,
  readQuestions,
  readReview,
  reviewMessages,
} from '../domain/interview.ts';
import type {
  InterviewContext,
  InterviewQuestion,
} from '../domain/interview.ts';
import type { LLMProvider, LLMResponse, Message } from '../llm/provider.ts';
import { getLLM, tryGetLLM } from '../llm/slots.ts';

const COUNTS = [5, 10];
const MAX_ANSWER = 6000;

const bad = (message: string) => new ApiError(400, 'invalid_body', message);

/** An interview as the page gets it: with the question waiting for an answer. */
export type InterviewView = Interview & {
  current: number | null;
  job: { id: number; title: string; company: string | null };
};

type Body = Record<string, unknown>;

function oneOf<T extends string>(
  value: unknown,
  options: readonly T[],
  what: string,
): T {
  if (!options.includes(value as T)) {
    throw bad(`"${what}" must be one of ${options.join(', ')}`);
  }
  return value as T;
}

function requireJob(id: number) {
  const job = getJob(id);
  if (!job) throw new ApiError(404, 'job_not_found', `Job ${id} not found`);
  return job;
}

function requireInterview(id: number): Interview {
  const interview = getInterview(id);
  if (!interview) {
    throw new ApiError(
      404,
      'interview_not_found',
      'That practice no longer exists',
    );
  }
  return interview;
}

export function viewInterview(id: number): InterviewView {
  const interview = requireInterview(id);
  const { title, company } = requireJob(interview.jobId);
  return {
    ...interview,
    current: interview.review ? null : currentQuestion(interview.questions),
    job: { id: interview.jobId, title, company },
  };
}

function context(
  of: Pick<Interview, 'jobId' | 'kind' | 'language' | 'feedbackLanguage'>,
): InterviewContext {
  const profile = getProfile();
  if (!profile) {
    throw new ApiError(409, 'profile_missing', 'Upload your master CV first');
  }
  return {
    cvText: cvSummary(profile.masterCv),
    job: requireJob(of.jobId),
    kind: of.kind,
    language: of.language,
    feedbackLanguage: of.feedbackLanguage,
  };
}

/** The conversation is writing work: the writing model does it when there is one. */
const interviewer = (): LLMProvider => tryGetLLM('strong') ?? getLLM('cheap');

async function ask(
  llm: LLMProvider,
  messages: Message[],
): Promise<LLMResponse> {
  try {
    return await llm.complete(messages);
  } catch (error) {
    throw new ApiError(
      502,
      'llm_failed',
      error instanceof Error ? error.message : 'LLM request failed',
    );
  }
}

export async function startInterview(
  jobId: number,
  body: Body,
): Promise<InterviewView> {
  const of = {
    jobId,
    kind: oneOf(body.kind, INTERVIEW_KINDS, 'kind'),
    language: oneOf(
      body.language ?? 'posting',
      INTERVIEW_LANGUAGES,
      'language',
    ),
    feedbackLanguage: oneOf(
      body.feedbackLanguage ?? 'en',
      ['en', 'es', 'pt'] as const,
      'feedbackLanguage',
    ),
  };
  const count = Number(body.count ?? 5);
  if (!COUNTS.includes(count)) {
    throw bad(`"count" must be ${COUNTS.join(' or ')}`);
  }
  const ctx = context(of);
  const llm = interviewer();
  console.log(`Interview practice: writing questions for "${ctx.job.title}"`);
  const questions = readQuestions(
    await ask(llm, questionMessages(ctx, count)),
    count,
  );
  return viewInterview(
    insertInterview({ ...of, model: llm.label, questions }).id,
  );
}

function answerText(value: unknown): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) throw bad('"answer" is empty');
  if (text.length > MAX_ANSWER) {
    throw bad(`"answer" is longer than ${MAX_ANSWER} characters`);
  }
  return text;
}

function questionAt(interview: Interview, index: unknown): InterviewQuestion {
  const question = Number.isInteger(index)
    ? interview.questions[index as number]
    : undefined;
  if (!question) throw bad('"index" is not one of the questions');
  return question;
}

/** Answers or skips the question that waits. `index` keeps a second tab from answering another one. */
export async function answerInterview(
  id: number,
  body: Body,
): Promise<InterviewView> {
  const interview = requireInterview(id);
  if (interview.review) {
    throw new ApiError(409, 'interview_finished', 'This practice has ended');
  }
  const question = questionAt(interview, body.index);
  if (currentQuestion(interview.questions) !== body.index) {
    throw new ApiError(409, 'already_answered', 'That question was answered');
  }
  if (body.skip === true) {
    // Skipping a follow-up keeps the answer it was about.
    if (question.followUp) question.followUp = null;
    else question.skipped = true;
    saveQuestions(id, interview.questions);
    return viewInterview(id);
  }
  const answer = answerText(body.answer);
  if (question.followUp) {
    question.followUp.answer = answer;
    saveQuestions(id, interview.questions);
    return viewInterview(id);
  }
  question.answer = answer;
  saveQuestions(id, interview.questions);
  try {
    const followUp = readFollowUp(
      await ask(
        interviewer(),
        followUpMessages(context(interview), question.question, answer),
      ),
    );
    // Read again: the practice may have been ended or deleted meanwhile.
    const now = getInterview(id);
    const same = now?.questions[body.index as number];
    if (followUp && now && same && !now.review && same.answer === answer) {
      same.followUp = { question: followUp, answer: null };
      saveQuestions(id, now.questions);
    }
  } catch (error) {
    // The interview goes on without a follow-up.
    console.error(
      `Interview practice: no follow-up (${error instanceof Error ? error.message : error})`,
    );
  }
  return viewInterview(id);
}

/** Ends the practice and reviews what was answered. */
export async function finishInterview(id: number): Promise<InterviewView> {
  const interview = requireInterview(id);
  if (interview.review) return viewInterview(id);
  const answered = interview.questions.filter((q) => q.answer !== null);
  if (answered.length === 0) {
    throw new ApiError(
      409,
      'nothing_answered',
      'Answer at least one question first',
    );
  }
  console.log(
    `Interview practice: reviewing ${answered.length} answer${answered.length === 1 ? '' : 's'}`,
  );
  const { answers, review } = readReview(
    await ask(interviewer(), reviewMessages(context(interview), answered)),
    answered.length,
  );
  answered.forEach((q, i) => {
    q.review = answers[i] ?? null;
    // A follow-up nobody answered is not part of the review.
    if (q.followUp?.answer === null) q.followUp = null;
  });
  for (const q of interview.questions) if (q.answer === null) q.skipped = true;
  saveReview(id, interview.questions, review);
  return viewInterview(id);
}

/** A new answer to one question of a finished practice, with its own review. */
export async function retryAnswer(
  id: number,
  body: Body,
): Promise<InterviewView> {
  const interview = requireInterview(id);
  if (!interview.review) {
    throw new ApiError(409, 'interview_running', 'Finish the practice first');
  }
  const tried: InterviewQuestion = {
    ...questionAt(interview, body.index),
    answer: answerText(body.answer),
    followUp: null,
    skipped: false,
  };
  const { answers } = readReview(
    await ask(interviewer(), reviewMessages(context(interview), [tried])),
    1,
  );
  // Read again, so an answer kept while the model was thinking stays kept.
  const { questions } = requireInterview(id);
  const index = body.index as number;
  questions[index] = {
    ...tried,
    review: answers[0]!,
    kept: questions[index]!.kept,
  };
  saveQuestions(id, questions);
  return viewInterview(id);
}

/** Keeps an answer for the day of the interview; null lets it go. */
export function keepAnswer(id: number, body: Body): InterviewView {
  const interview = requireInterview(id);
  const question = questionAt(interview, body.index);
  question.kept = body.text === null ? null : answerText(body.text);
  saveQuestions(id, interview.questions);
  return viewInterview(id);
}
