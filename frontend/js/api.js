import { API_BASE } from '../config.js';
import { getLanguage, mark, t } from './i18n.js';

// What the backend says in English, by its code, for the other languages. Only codes with one plain
// meaning are here; anything else is shown as the backend wrote it.
const BY_CODE = {
  internal_error: mark('Something went wrong in the app. Try again.'),
  profile_missing: mark('Add your CV first.'),
  no_targets: mark('Add a target job first, and keep at least one switched on.'),
  search_running: mark('A search is running. Wait for it to finish.'),
  llm_not_configured: mark('No AI model is set for this. Add one in Settings first.'),
  llm_bad_output: mark('The answer from the AI could not be used. Try again.'),
  invalid_answer: mark(
    'That answer is not a usable target draft. Copy the whole answer, from the first brace to the last.',
  ),
  invalid_link: mark('That is not a web address. Copy the link from the address bar of the job page.'),
  telegram_no_chat: mark('No message found. Open your bot in Telegram, send it any message, and try again.'),
  not_applied: mark('Mark the job as applied first.'),
  pictures_not_private: mark(
    'Pictures cannot be checked for contact details, so they are not sent while contact details are kept from the model. Paste the text instead.',
  ),
  target_not_found: mark('That target job no longer exists.'),
  job_not_found: mark('That job no longer exists.'),
  model_not_found: mark('That model is no longer saved.'),
  interview_not_found: mark('That practice no longer exists.'),
  already_answered: mark('That question was already answered. Reload the page.'),
  pairing_wrong_code: mark('That code is not right. Look again in Settings on the computer.'),
  pairing_locked: mark('Too many wrong codes. Wait ten minutes and try again.'),
  local_only: mark('This can only be changed on the computer the app runs on.'),
};

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(API_BASE + path, {
      method,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      0,
      'unreachable',
      t('Can\'t reach the backend at {address}. Start it with "npm start" in the backend folder.', {
        address: API_BASE,
      }),
    );
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const e = data?.error;
    const known = getLanguage() !== 'en' && BY_CODE[e?.code];
    throw new ApiError(res.status, e?.code ?? 'error', known ? t(known) : (e?.message ?? res.statusText), e?.details);
  }
  return data;
}

const qs = (params) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, v);
  const s = q.toString();
  return s ? `?${s}` : '';
};

export const api = {
  health: () => request('GET', '/api/health'),
  getProfile: () => request('GET', '/api/profile'),
  putProfile: (cv) => request('PUT', '/api/profile', cv),
  profileMaterial: (item) => request('POST', '/api/profile/material', item),
  profileBuild: (turn) => request('POST', '/api/profile/build', turn),
  profileFirstPrompt: (materials) => request('POST', '/api/profile/build/prompt', { materials }),
  profileFirstAnswer: (answer, contacts) => request('POST', '/api/profile/build/answer', { answer, contacts }),
  getFormAnswers: () => request('GET', '/api/forms/answers'),
  putFormAnswers: (answers) => request('PUT', '/api/forms/answers', answers),
  prefillFormAnswers: (questions, suggest = false) =>
    request('POST', '/api/forms/answers/prefill', { questions, suggest }),
  getSettings: () => request('GET', '/api/settings'),
  putSettings: (settings) => request('PUT', '/api/settings', settings),
  backupNow: () => request('POST', '/api/backup'),
  pairDevice: (code) => request('POST', '/api/network/pair', { code }),
  resetPairing: () => request('POST', '/api/network/reset'),
  findTelegramChat: () => request('POST', '/api/notify/find-chat'),
  testTelegram: () => request('POST', '/api/notify/test'),
  browserScreens: () => request('GET', '/api/browser/screens'),
  openBrowser: (url) => request('POST', '/api/browser/open', url ? { url } : {}),
  targets: () => request('GET', '/api/targets'),
  draftTarget: (description) => request('POST', '/api/targets/draft', { description }),
  draftTargetPrompt: (description) => request('POST', '/api/targets/draft/prompt', { description }),
  draftTargetFromAnswer: (description, answer) => request('POST', '/api/targets/draft/answer', { description, answer }),
  reviseTarget: (target, instruction) => request('POST', '/api/targets/revise', { target, instruction }),
  createTarget: (target) => request('POST', '/api/targets', target),
  updateTarget: (id, target) => request('PUT', `/api/targets/${encodeURIComponent(id)}`, target),
  deleteTarget: (id) => request('DELETE', `/api/targets/${encodeURIComponent(id)}`),
  startSearch: (body) => request('POST', '/api/searches', body),
  searches: (limit = 5) => request('GET', `/api/searches${qs({ limit })}`),
  search: (id) => request('GET', `/api/searches/${id}`),
  stats: () => request('GET', '/api/stats'),
  launchpad: () => request('GET', '/api/launchpad'),
  learnWeights: () => request('POST', '/api/scoring/learn'),
  setWeights: (weights) => request('PUT', '/api/scoring/weights', weights),
  resetWeights: () => request('DELETE', '/api/scoring/learn'),
  jobs: (params) => request('GET', `/api/jobs${qs(params)}`),
  jobCounts: (target) => request('GET', `/api/jobs/counts${qs({ target })}`),
  job: (id) => request('GET', `/api/jobs/${id}`),
  readJobLink: (url, text) => request('POST', '/api/jobs/read', text ? { url, text } : { url }),
  addJob: (draft) => request('POST', '/api/jobs', draft),
  patchJob: (id, patch) => request('PATCH', `/api/jobs/${id}`, patch),
  applications: () => request('GET', '/api/applications'),
  patchApplication: (id, patch) => request('PATCH', `/api/jobs/${id}/application`, patch),
  promptFor: (id, kind, asFile) => request('POST', `/api/jobs/${id}/prompt`, { kind, asFile }),
  tailor: (id, kind, modelId) => request('POST', `/api/jobs/${id}/tailor`, { kind, modelId }),
  interviews: (jobId) => request('GET', `/api/jobs/${jobId}/interviews`),
  startInterview: (jobId, options) => request('POST', `/api/jobs/${jobId}/interviews`, options),
  interview: (id) => request('GET', `/api/interviews/${id}`),
  answerInterview: (id, answer) => request('POST', `/api/interviews/${id}/answers`, answer),
  finishInterview: (id) => request('POST', `/api/interviews/${id}/finish`),
  retryInterview: (id, answer) => request('POST', `/api/interviews/${id}/retry`, answer),
  keepInterviewAnswer: (id, answer) => request('PUT', `/api/interviews/${id}/kept`, answer),
  deleteInterview: (id) => request('DELETE', `/api/interviews/${id}`),
  documentPdf: (id, documentId) => request('POST', `/api/jobs/${id}/documents/${documentId}/pdf`),
  addModel: (model) => request('POST', '/api/models', model),
  updateModel: (id, model) => request('PUT', `/api/models/${encodeURIComponent(id)}`, model),
  deleteModel: (id) => request('DELETE', `/api/models/${encodeURIComponent(id)}`),
  claudeCode: () => request('GET', '/api/claude-code'),
  setClaudeCode: (path) => request('PUT', '/api/claude-code', { path }),
  testModel: (id) => request('POST', `/api/models/${encodeURIComponent(id)}/test`),
};
