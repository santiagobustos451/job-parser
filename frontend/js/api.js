import { API_BASE } from '../config.js';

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
      `Can't reach the backend at ${API_BASE}. Start it with "npm start" in the backend folder.`,
    );
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const e = data?.error;
    throw new ApiError(res.status, e?.code ?? 'error', e?.message ?? res.statusText, e?.details);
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
  getFormAnswers: () => request('GET', '/api/forms/answers'),
  putFormAnswers: (answers) => request('PUT', '/api/forms/answers', answers),
  getSettings: () => request('GET', '/api/settings'),
  putSettings: (settings) => request('PUT', '/api/settings', settings),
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
  documentPdf: (id, documentId) => request('POST', `/api/jobs/${id}/documents/${documentId}/pdf`),
  addModel: (model) => request('POST', '/api/models', model),
  updateModel: (id, model) => request('PUT', `/api/models/${encodeURIComponent(id)}`, model),
  deleteModel: (id) => request('DELETE', `/api/models/${encodeURIComponent(id)}`),
  testModel: (id) => request('POST', `/api/models/${encodeURIComponent(id)}/test`),
};
