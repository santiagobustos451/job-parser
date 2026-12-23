import {
  countJobs,
  getJob,
  getJobScores,
  getJobStatus,
  listCopies,
  isArchived,
  restoreJob,
  listJobs,
  setJobStatus,
} from '../db/repos/jobs.ts';
import type { JobSort, JobStatusValue } from '../db/repos/jobs.ts';
import {
  getApplication,
  listApplications,
  STAGES,
  updateApplication,
} from '../db/repos/applications.ts';
import type { Stage } from '../db/repos/applications.ts';
import { payFacts, workMode } from '../domain/job-facts.ts';
import { restartNeeded } from './stale.ts';
import { captureJobs, parseCapture } from '../runs/capture.ts';
import { addJob, readJobLink } from '../runs/add-job.ts';
import {
  buildTurn,
  firstDraftPrompt,
  readFirstDraft,
  readMaterial,
} from '../runs/profile-build.ts';
import { COUNTRIES, findCountry, inHomeCountry } from '../domain/countries.ts';
import type { StoredJob } from '../jobs/types.ts';
import { launchLinks } from '../domain/launchpad.ts';
import {
  browserAvailability,
  browserSession,
  htmlToPdf,
} from '../browser/session.ts';
import { listScreens } from '../browser/screens.ts';
import { insertDocument, listDocuments } from '../db/repos/documents.ts';
import { deleteInterview, listInterviews } from '../db/repos/interviews.ts';
import { getProfile, saveProfile } from '../db/repos/profile.ts';
import {
  MAX_PREFILL_QUESTIONS,
  prefillAnswers,
} from '../domain/forms/prefill.ts';
import { getSearchRun, listSearchRuns } from '../db/repos/searches.ts';
import { backupNow, checkBackupFolder } from '../db/backup.ts';
import {
  applyNetwork,
  networkAddresses,
  pairingCode,
  resetPairing,
} from './network.ts';
import {
  getClaudePath,
  getSettings,
  setBrowserSettings,
  setClaudePath,
  setNotifySettings,
  setPrivacySettings,
  setSearchSettings,
  setBackupSettings,
  getLastBackup,
  getNetworkSettings,
  setNetworkSettings,
  getPairedDevices,
  getLearnedWeights,
  chosenCountry,
  getFormAnswers,
  setFormAnswers,
  setLearnedWeights,
} from '../db/repos/settings.ts';
import { outcomesBySource, outcomesByTarget } from '../db/repos/stats.ts';
import { wordStats } from '../db/repos/search-words.ts';
import {
  collectSamples,
  learnWeights,
  MIN_EACH,
} from '../domain/scoring/learn.ts';
import type { Weights } from '../domain/scoring/learn.ts';
import { scoreTarget } from '../domain/scoring/score-target.ts';
import { DET_WEIGHTS } from '../domain/scoring/weights.ts';
import { listSources } from '../jobs/source.ts';
import { parseBoard } from '../jobs/sources/company-boards.ts';
import {
  createTarget,
  deleteTarget,
  getTarget,
  listTargets,
  updateTarget,
} from '../db/repos/targets.ts';
import {
  claudeAt,
  claudeModels,
  findClaude,
  isClaudeCode,
  updateClaude,
} from '../llm/claude-code.ts';
import { validateMasterProfile } from '../domain/cv/validate.ts';
import { remoteEligibility } from '../domain/filters/eligibility.ts';
import { findTelegramChat, sendTelegram } from '../notify/telegram.ts';
import { cvSkills, cvSummary } from '../domain/cv/summary.ts';
import { buildApplicationPrompt } from '../domain/prompts/application.ts';
import { draftDocument } from '../runs/draft-document.ts';
import {
  answerInterview,
  finishInterview,
  keepAnswer,
  retryAnswer,
  startInterview,
  viewInterview,
} from '../runs/interview.ts';
import {
  applicationFiles,
  documentFile,
  draftForm,
  fillForm,
  jobsForPage,
  parseAnswers,
  parseFields,
  parseFilled,
  parseQuestions,
  recognizeForm,
  withAnswer,
} from '../runs/form-fill.ts';
import { withBotPaused } from '../runs/telegram-bot.ts';
import type { ApplicationKind } from '../domain/prompts/application.ts';
import {
  draftPrompt,
  draftTarget,
  parseDraft,
} from '../domain/target-draft.ts';
import {
  MAX_INSTRUCTION_LENGTH,
  MIN_INSTRUCTION_LENGTH,
  parseEditableTarget,
  reviseTarget,
} from '../domain/target-revise.ts';
import { parseTargetInput, withHomePlaces } from '../domain/targets.ts';
import { slugify } from '../domain/text.ts';
import { getLLM, providerFor, tryGetLLM } from '../llm/slots.ts';
import {
  addModel,
  applySlots,
  chooseClaude,
  claudeInUse,
  findModel,
  removeModel,
  testModel,
  updateModel,
} from '../domain/llm-models.ts';
import { startSearch } from '../runs/search-run.ts';
import type {
  BrowserSettings,
  LlmModel,
  NotifySettings,
  SearchSettings,
} from '../types/settings.ts';
import { ApiError } from './errors.ts';
import { route } from './http.ts';
import type { Route } from './http.ts';

type Obj = Record<string, unknown>;

function claudeProgram(): string {
  const path = findClaude(getClaudePath());
  if (!path) {
    throw new ApiError(
      404,
      'claude_not_found',
      'Claude Code was not found on this computer',
    );
  }
  return path;
}

async function offeredModels() {
  try {
    return await claudeModels(claudeProgram());
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      502,
      'claude_models_failed',
      error instanceof Error ? error.message : String(error),
    );
  }
}

/** The job the person described, for drafting a target from it. */
function targetDescription(body: unknown): string {
  const o = asObject(body);
  const description =
    typeof o.description === 'string' ? o.description.trim() : '';
  if (description.length < 10) {
    throw new ApiError(
      400,
      'invalid_body',
      '"description" must be at least 10 characters',
    );
  }
  return description;
}

function asObject(body: unknown, what = 'Body'): Obj {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'invalid_body', `${what} must be a JSON object`);
  }
  return body as Obj;
}

/** The five keyword-score weights set by hand: each 0 to 100, 100 together. */
function parseWeights(body: unknown): Weights {
  const o = asObject(body);
  const weights = {} as Weights;
  let total = 0;
  for (const part of Object.keys(DET_WEIGHTS) as (keyof Weights)[]) {
    const value = o[part];
    if (
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      value < 0 ||
      value > 100
    ) {
      throw new ApiError(
        400,
        'invalid_body',
        `"${part}" must be a number from 0 to 100`,
      );
    }
    weights[part] = value;
    total += value;
  }
  // Learned weights are rounded to one decimal, so their sum can be a little off.
  if (Math.abs(total - 100) > 0.5) {
    throw new ApiError(400, 'invalid_body', 'The weights must add up to 100');
  }
  return weights;
}

function parseId(value: string | undefined): number {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) {
    throw new ApiError(400, 'invalid_id', 'Id must be a positive integer');
  }
  return id;
}

/** A real calendar day written YYYY-MM-DD. */
function isDay(value: unknown): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function intParam(
  query: URLSearchParams,
  name: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = query.get(name);
  if (raw === null) {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new ApiError(
      400,
      'invalid_query',
      `"${name}" must be an integer from ${min} to ${max}`,
    );
  }
  return value;
}

function requireJob(id: number) {
  const job = getJob(id);
  if (!job) {
    throw new ApiError(404, 'job_not_found', `Job ${id} not found`);
  }
  return job;
}

function requireProfile() {
  const profile = getProfile();
  if (!profile) {
    throw new ApiError(409, 'profile_missing', 'Upload your master CV first');
  }
  return profile;
}

// --- Settings ---

function publicModel(model: LlmModel) {
  return {
    id: model.id,
    label: model.label,
    baseUrl: model.baseUrl,
    model: model.model,
    hasKey: model.apiKey !== '',
    images: model.images,
  };
}

function publicNotify(notify: NotifySettings) {
  return {
    hasToken: notify.telegramToken !== '',
    telegramChatId: notify.telegramChatId,
    digestSize: notify.digestSize,
    minScore: notify.minScore,
  };
}

/** Settings that run programs, write files or open the app to the network: only from the computer itself. */
function localOnly(fromNetwork: boolean, what: string): void {
  if (fromNetwork) {
    throw new ApiError(
      403,
      'local_only',
      `${what} can only be changed on the computer the app runs on`,
    );
  }
}

function parseNetworkSettings(value: unknown) {
  const o = asObject(value, 'network');
  const next = { ...getNetworkSettings() };
  if (o.enabled !== undefined) {
    if (typeof o.enabled !== 'boolean') {
      throw new ApiError(
        400,
        'invalid_settings',
        'network.enabled must be true or false',
      );
    }
    next.enabled = o.enabled;
  }
  if (o.port !== undefined) {
    const n = o.port;
    if (
      typeof n !== 'number' ||
      !Number.isInteger(n) ||
      n < 1024 ||
      n > 65535
    ) {
      throw new ApiError(
        400,
        'invalid_settings',
        'network.port must be an integer from 1024 to 65535',
      );
    }
    next.port = n;
  }
  return next;
}

function networkResponse(fromNetwork: boolean) {
  const network = getNetworkSettings();
  return {
    ...network,
    addresses: networkAddresses(network.port),
    devices: getPairedDevices().map(({ label, at }) => ({ label, at })),
    /** Only shown on the computer: a paired device cannot read it to pair others. */
    code: fromNetwork ? null : pairingCode(),
    here: !fromNetwork,
  };
}

function parseBackupSettings(value: unknown) {
  const o = asObject(value, 'backup');
  const next = { ...getSettings().backup };
  if (o.folder !== undefined) {
    if (typeof o.folder !== 'string') {
      throw new ApiError(
        400,
        'invalid_settings',
        'backup.folder must be a string',
      );
    }
    try {
      next.folder = checkBackupFolder(o.folder);
    } catch (error) {
      throw new ApiError(400, 'invalid_settings', (error as Error).message);
    }
  }
  if (o.keep !== undefined) {
    const n = o.keep;
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > 100) {
      throw new ApiError(
        400,
        'invalid_settings',
        'backup.keep must be an integer from 1 to 100',
      );
    }
    next.keep = n;
  }
  return next;
}

function parseNotifySettings(value: unknown): NotifySettings {
  const o = asObject(value, 'notify');
  const next: NotifySettings = { ...getSettings().notify };
  for (const field of ['telegramToken', 'telegramChatId'] as const) {
    if (o[field] !== undefined) {
      if (typeof o[field] !== 'string') {
        throw new ApiError(
          400,
          'invalid_settings',
          `notify.${field} must be a string`,
        );
      }
      next[field] = o[field].trim();
    }
  }
  for (const [field, min, max] of [
    ['digestSize', 1, 50],
    ['minScore', 0, 100],
  ] as const) {
    if (o[field] !== undefined) {
      const n = o[field];
      if (typeof n !== 'number' || !Number.isInteger(n) || n < min || n > max) {
        throw new ApiError(
          400,
          'invalid_settings',
          `notify.${field} must be an integer from ${min} to ${max}`,
        );
      }
      next[field] = n;
    }
  }
  return next;
}

/** Telegram failures are the user's to fix (wrong token, bot not started), so they are 400s. */
async function telegram<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    throw new ApiError(
      400,
      'telegram_failed',
      error instanceof Error ? error.message : String(error),
    );
  }
}

function requireToken(): string {
  const { telegramToken } = getSettings().notify;
  if (!telegramToken) {
    throw new ApiError(400, 'telegram_not_set', 'Save a bot token first');
  }
  return telegramToken;
}

async function settingsResponse(fromNetwork = false) {
  const settings = getSettings();
  const supportedPlatforms = await Promise.all(
    listSources().map(async (source) => {
      const availability = await source.availability();
      return {
        id: source.id,
        label: source.label,
        needsBrowser: source.needsBrowser,
        /** Codes of the only countries it has jobs in; null = any. */
        countries: source.countries ?? null,
        available: availability.ok,
        ...(availability.ok ? {} : { reason: availability.reason }),
      };
    }),
  );
  return {
    llm: {
      models: settings.llmModels.map(publicModel),
      slots: settings.llmSlots,
    },
    search: settings.search,
    browser: settings.browser,
    notify: publicNotify(settings.notify),
    privacy: settings.privacy,
    backup: { ...settings.backup, last: getLastBackup() },
    network: networkResponse(fromNetwork),
    supportedPlatforms,
    countries: COUNTRIES.map(({ name, code, currency }) => ({
      name,
      code,
      currency,
    })),
  };
}

function parseSearchSettings(value: unknown): SearchSettings {
  const o = asObject(value, 'search');
  const current = getSettings().search;
  const next: SearchSettings = { ...current };

  if (o.platforms !== undefined) {
    const known = listSources().map((s) => s.id);
    if (
      !Array.isArray(o.platforms) ||
      o.platforms.length === 0 ||
      o.platforms.some((p) => typeof p !== 'string' || !known.includes(p))
    ) {
      throw new ApiError(
        400,
        'invalid_settings',
        `search.platforms must be a non-empty subset of: ${known.join(', ')}`,
      );
    }
    next.platforms = o.platforms as string[];
  }
  if (o.country !== undefined) {
    if (typeof o.country !== 'string' || o.country.trim() === '') {
      throw new ApiError(
        400,
        'invalid_settings',
        'search.country must be a non-empty string',
      );
    }
    next.country = findCountry(o.country)?.name ?? o.country.trim();
  }
  if (o.city !== undefined) {
    if (typeof o.city !== 'string' || o.city.trim().length > 80) {
      throw new ApiError(
        400,
        'invalid_settings',
        'search.city must be text of at most 80 characters',
      );
    }
    next.city = o.city.trim();
  }
  if (o.companyBoards !== undefined) {
    if (
      !Array.isArray(o.companyBoards) ||
      o.companyBoards.length > 200 ||
      o.companyBoards.some((b) => typeof b !== 'string' || !parseBoard(b))
    ) {
      throw new ApiError(
        400,
        'invalid_settings',
        'search.companyBoards must be a list like "greenhouse:gitlab", "lever:toptal" or "ashby:ramp"',
      );
    }
    next.companyBoards = [
      ...new Set(
        (o.companyBoards as string[]).map((b) => b.trim().toLowerCase()),
      ),
    ];
  }
  for (const [field, min, max] of [
    ['resultsWanted', 1, 100],
    ['hoursOld', 1, 24 * 60],
    ['llmTopN', 0, 100],
    ['maxPagesPerQuery', 1, 10],
    ['maxQueries', 1, 30],
  ] as const) {
    if (o[field] !== undefined) {
      const n = o[field];
      if (typeof n !== 'number' || !Number.isInteger(n) || n < min || n > max) {
        throw new ApiError(
          400,
          'invalid_settings',
          `search.${field} must be an integer from ${min} to ${max}`,
        );
      }
      next[field] = n;
    }
  }
  return next;
}

function parseBrowserSettings(value: unknown): BrowserSettings {
  const o = asObject(value, 'browser');
  const next: BrowserSettings = { ...getSettings().browser };

  if (o.executablePath !== undefined) {
    if (o.executablePath !== null && typeof o.executablePath !== 'string') {
      throw new ApiError(
        400,
        'invalid_settings',
        'browser.executablePath must be a string or null',
      );
    }
    next.executablePath = o.executablePath?.trim() || null;
  }
  if (o.screen !== undefined) {
    const ok =
      o.screen === 'secondary' ||
      o.screen === 'primary' ||
      (typeof o.screen === 'number' &&
        Number.isInteger(o.screen) &&
        o.screen >= 0);
    if (!ok) {
      throw new ApiError(
        400,
        'invalid_settings',
        'browser.screen must be "secondary", "primary" or a display index',
      );
    }
    next.screen = o.screen as BrowserSettings['screen'];
  }
  if (o.keepOpen !== undefined) {
    if (typeof o.keepOpen !== 'boolean') {
      throw new ApiError(
        400,
        'invalid_settings',
        'browser.keepOpen must be true or false',
      );
    }
    next.keepOpen = o.keepOpen;
  }
  return next;
}

// --- Routes ---

/** "City, Country" from the saved profile, for a target's starting places. */
/** Where the user lives: the city given in settings, else the profile's location. */
const profileLocation = (): string | null =>
  getSettings().search.city || getProfile()?.masterCv.identity.location || null;

export const routes: Route[] = [
  route('GET', '/api/health', () => ({
    body: {
      status: 'ok',
      restartNeeded: restartNeeded(),
      setup: {
        countryChosen: chosenCountry() !== null,
        llmCheapConfigured: getSettings().llmCheap !== null,
        llmStrongConfigured: getSettings().llmStrong !== null,
        profileLoaded: getProfile() !== null,
        targetCount: listTargets().length,
        searched: listSearchRuns(1).length > 0,
      },
    },
  })),

  // Profile
  route('GET', '/api/profile', () => {
    const profile = getProfile();
    if (!profile) {
      throw new ApiError(404, 'profile_missing', 'No master CV uploaded yet');
    }
    return { body: profile };
  }),
  route('PUT', '/api/profile', ({ body }) => {
    const result = validateMasterProfile(body);
    if (!result.ok) {
      throw new ApiError(
        400,
        'invalid_profile',
        'Master CV is not valid',
        result.errors,
      );
    }
    return { body: saveProfile(result.value) };
  }),
  // Profile builder: read what the user adds, then draft with the everyday model. Neither saves.
  route('POST', '/api/profile/material', async ({ body }) => ({
    body: await readMaterial(body),
  })),
  route('POST', '/api/profile/build', async ({ body }) => ({
    body: await buildTurn(body),
  })),
  // The first draft through the person's own online chat: copy the prompt, paste the answer back.
  route('POST', '/api/profile/build/prompt', async ({ body }) => ({
    body: await firstDraftPrompt(body),
  })),
  route('POST', '/api/profile/build/answer', async ({ body }) => ({
    body: await readFirstDraft(body),
  })),

  // Settings
  route('GET', '/api/settings', async ({ fromNetwork }) => ({
    body: await settingsResponse(fromNetwork),
  })),
  route('PUT', '/api/settings', async ({ body, fromNetwork }) => {
    const o = asObject(body);
    // Parse everything first so an invalid field changes nothing.
    const llm = o.llm === undefined ? {} : asObject(o.llm, 'llm');
    const search =
      o.search === undefined ? undefined : parseSearchSettings(o.search);
    const browser =
      o.browser === undefined ? undefined : parseBrowserSettings(o.browser);
    const notify =
      o.notify === undefined ? undefined : parseNotifySettings(o.notify);
    const privacy = o.privacy === undefined ? undefined : asObject(o.privacy);
    const backup =
      o.backup === undefined ? undefined : parseBackupSettings(o.backup);
    const network =
      o.network === undefined ? undefined : parseNetworkSettings(o.network);
    const before = getSettings();
    if (network !== undefined) localOnly(fromNetwork, 'Network access');
    if (
      browser !== undefined &&
      browser.executablePath !== before.browser.executablePath
    ) {
      localOnly(fromNetwork, 'The browser program');
    }
    if (backup !== undefined && backup.folder !== before.backup.folder) {
      localOnly(fromNetwork, 'The backup folder');
    }
    if (
      privacy !== undefined &&
      typeof privacy.shareContactDetails !== 'boolean'
    ) {
      throw new ApiError(
        400,
        'invalid_settings',
        'privacy.shareContactDetails must be true or false',
      );
    }

    // Slots are validated and saved together, so they go first: if they are
    // invalid nothing else is written.
    if (llm.slots !== undefined) applySlots(llm.slots);
    if (search !== undefined) setSearchSettings(search);
    if (browser !== undefined) setBrowserSettings(browser);
    if (notify !== undefined) setNotifySettings(notify);
    if (backup !== undefined) setBackupSettings(backup);
    if (privacy !== undefined) {
      setPrivacySettings({
        shareContactDetails: privacy.shareContactDetails === true,
      });
    }
    if (network !== undefined) {
      const was = getNetworkSettings();
      setNetworkSettings(network);
      try {
        await applyNetwork();
      } catch (error) {
        setNetworkSettings(was);
        await applyNetwork().catch(() => {});
        const busy = (error as NodeJS.ErrnoException).code === 'EADDRINUSE';
        throw new ApiError(
          409,
          'network_failed',
          busy
            ? `Port ${network.port} is already used by another program. Pick another one`
            : `The app could not open to the network: ${(error as Error).message}`,
        );
      }
    }
    return { body: await settingsResponse(fromNetwork) };
  }),

  route('POST', '/api/network/reset', ({ fromNetwork }) => {
    localOnly(fromNetwork, 'The pairing code');
    resetPairing();
    console.log('New pairing code: every device on the network was signed out');
    return { body: networkResponse(false) };
  }),

  route('POST', '/api/backup', async () => {
    if (!getSettings().backup.folder) {
      throw new ApiError(
        400,
        'backup_no_folder',
        'Choose a backup folder first',
      );
    }
    try {
      await backupNow();
    } catch (error) {
      throw new ApiError(500, 'backup_failed', (error as Error).message);
    }
    return { body: getLastBackup() };
  }),

  // Daily digest (Telegram)
  route('POST', '/api/notify/find-chat', async () => {
    const token = requireToken();
    // The button listener also receives messages, so it may have seen the chat first.
    const chat = await telegram(() =>
      withBotPaused(
        async (lastChat) => (await findTelegramChat(token)) ?? lastChat,
      ),
    );
    if (!chat) {
      throw new ApiError(
        400,
        'telegram_no_chat',
        'No message found. Open your bot in Telegram, send it any message, and try again',
      );
    }
    setNotifySettings({ ...getSettings().notify, telegramChatId: chat.chatId });
    return { body: { ...publicNotify(getSettings().notify), name: chat.name } };
  }),
  route('POST', '/api/notify/test', async () => {
    const token = requireToken();
    const { telegramChatId } = getSettings().notify;
    if (!telegramChatId) {
      throw new ApiError(400, 'telegram_not_set', 'Set the chat first');
    }
    await telegram(() =>
      sendTelegram({ token, chatId: telegramChatId }, [
        'Job matches: test message. The daily digest will arrive here.',
      ]),
    );
    return { body: { sent: true } };
  }),

  // Saved models
  route('POST', '/api/models', ({ body }) => ({
    status: 201,
    body: publicModel(addModel(body)),
  })),
  route('PUT', '/api/models/:id', ({ params, body }) => ({
    body: publicModel(updateModel(params.id as string, body)),
  })),
  route('DELETE', '/api/models/:id', ({ params }) => {
    removeModel(params.id as string);
    return { status: 204, body: null };
  }),
  route('POST', '/api/models/:id/test', async ({ params }) => ({
    body: await testModel(params.id as string),
  })),

  // Claude Code, for the bridge
  route('GET', '/api/claude-code', () => {
    const path = findClaude(getClaudePath());
    return {
      body: {
        found: path !== null,
        path,
        windows: process.platform === 'win32',
      },
    };
  }),
  route('PUT', '/api/claude-code', async ({ body, fromNetwork }) => {
    localOnly(fromNetwork, 'Where Claude Code is');
    const typed = asObject(body).path;
    if (typeof typed !== 'string' || typed.length > 1000) {
      throw new ApiError(400, 'invalid_body', 'path must be text');
    }
    const path = claudeAt(typed);
    if (!path || !(await isClaudeCode(path))) {
      throw new ApiError(
        400,
        'claude_not_found',
        'Claude Code is not at that location',
      );
    }
    setClaudePath(path);
    return {
      body: { found: true, path, windows: process.platform === 'win32' },
    };
  }),
  // The launcher's model choices: what the signed-in plan has right now.
  route('GET', '/api/claude-code/models', async () => ({
    body: { models: await offeredModels(), ...claudeInUse() },
  })),
  route('PUT', '/api/claude-code/models', async ({ body }) => {
    const models = await offeredModels();
    chooseClaude(body, models);
    return { body: { models, ...claudeInUse() } };
  }),
  route('POST', '/api/claude-code/update', async ({ fromNetwork }) => {
    localOnly(fromNetwork, 'Updating Claude Code');
    const path = claudeProgram();
    try {
      return { body: { message: await updateClaude(path) } };
    } catch (error) {
      throw new ApiError(
        502,
        'claude_update_failed',
        error instanceof Error ? error.message : String(error),
      );
    }
  }),

  // Browser window
  route('GET', '/api/browser/screens', async () => ({
    body: { screens: await listScreens() },
  })),
  route('POST', '/api/browser/open', async ({ body }) => {
    const url = body === undefined ? undefined : asObject(body).url;
    if (url !== undefined) {
      let valid = false;
      try {
        valid =
          typeof url === 'string' &&
          ['http:', 'https:'].includes(new URL(url).protocol);
      } catch {
        // falls through to the 400 below
      }
      if (!valid) {
        throw new ApiError(
          400,
          'invalid_body',
          '"url" must be an http:// or https:// address',
        );
      }
    }
    const availability = await browserAvailability();
    if (!availability.ok) {
      throw new ApiError(409, 'browser_unavailable', availability.reason);
    }
    try {
      await browserSession.open(url as string | undefined);
    } catch (error) {
      throw new ApiError(
        500,
        'browser_failed',
        error instanceof Error ? error.message : String(error),
      );
    }
    return { body: { ok: true } };
  }),

  // Targets
  route('GET', '/api/targets', () => ({ body: listTargets() })),
  route('POST', '/api/targets/draft', async ({ body }) => {
    const description = targetDescription(body);
    const profile = getProfile();
    const llm = getLLM('cheap');
    try {
      const draft = await draftTarget(
        llm,
        description,
        profile ? cvSkills(profile.masterCv) : [],
      );
      return { body: { ...draft, description } };
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        502,
        'llm_failed',
        error instanceof Error ? error.message : 'LLM request failed',
      );
    }
  }),
  route('POST', '/api/targets/draft/prompt', ({ body }) => {
    const profile = getProfile();
    return {
      body: {
        prompt: draftPrompt(
          targetDescription(body),
          profile ? cvSkills(profile.masterCv) : [],
          profile ? cvSummary(profile.masterCv) : null,
        ),
      },
    };
  }),
  route('POST', '/api/targets/draft/answer', ({ body }) => {
    const description = targetDescription(body);
    const answer = asObject(body).answer;
    if (typeof answer !== 'string' || answer.trim() === '') {
      throw new ApiError(400, 'invalid_body', '"answer" must be text');
    }
    try {
      return { body: { ...parseDraft(answer), description } };
    } catch {
      throw new ApiError(
        400,
        'invalid_answer',
        'That answer is not a usable target draft. Copy the whole answer, from the first brace to the last.',
      );
    }
  }),
  route('POST', '/api/targets/revise', async ({ body }) => {
    const o = asObject(body);
    const instruction =
      typeof o.instruction === 'string' ? o.instruction.trim() : '';
    if (
      instruction.length < MIN_INSTRUCTION_LENGTH ||
      instruction.length > MAX_INSTRUCTION_LENGTH
    ) {
      throw new ApiError(
        400,
        'invalid_body',
        `"instruction" must be ${MIN_INSTRUCTION_LENGTH}-${MAX_INSTRUCTION_LENGTH} characters`,
      );
    }
    const current = parseEditableTarget(o.target);
    const llm = getLLM('cheap');
    try {
      const profile = getProfile();
      return {
        body: await reviseTarget(
          llm,
          current,
          instruction,
          profile ? cvSkills(profile.masterCv) : [],
        ),
      };
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        502,
        'llm_failed',
        error instanceof Error ? error.message : 'LLM request failed',
      );
    }
  }),
  route('POST', '/api/targets', ({ body }) => {
    const input = parseTargetInput(body);
    const requestedId = (body as Obj).id;
    const id =
      typeof requestedId === 'string' && requestedId
        ? slugify(requestedId)
        : slugify(input.name);
    if (getTarget(id)) {
      throw new ApiError(409, 'target_exists', `Target "${id}" already exists`);
    }
    return {
      status: 201,
      body: createTarget(id, withHomePlaces(input, profileLocation())),
    };
  }),
  route('PUT', '/api/targets/:id', ({ params, body }) => {
    const target = updateTarget(
      params.id as string,
      withHomePlaces(parseTargetInput(body), profileLocation()),
    );
    if (!target) {
      throw new ApiError(
        404,
        'target_not_found',
        `Target "${params.id}" not found`,
      );
    }
    return { body: target };
  }),
  route('DELETE', '/api/targets/:id', ({ params }) => {
    if (!deleteTarget(params.id as string)) {
      throw new ApiError(
        404,
        'target_not_found',
        `Target "${params.id}" not found`,
      );
    }
    return { status: 204, body: null };
  }),

  // Searches
  route('POST', '/api/searches', ({ body }) => {
    const o = body === undefined ? {} : asObject(body);
    if (
      o.targetIds !== undefined &&
      (!Array.isArray(o.targetIds) ||
        o.targetIds.some((t) => typeof t !== 'string'))
    ) {
      throw new ApiError(
        400,
        'invalid_body',
        '"targetIds" must be an array of strings',
      );
    }
    if (o.scrape !== undefined && typeof o.scrape !== 'boolean') {
      throw new ApiError(400, 'invalid_body', '"scrape" must be a boolean');
    }
    if (o.rerate !== undefined && typeof o.rerate !== 'boolean') {
      throw new ApiError(400, 'invalid_body', '"rerate" must be a boolean');
    }
    const id = startSearch({
      targetIds: o.targetIds as string[] | undefined,
      scrape: (o.scrape as boolean | undefined) ?? true,
      rerate: (o.rerate as boolean | undefined) ?? false,
    });
    return { status: 202, body: getSearchRun(id) };
  }),
  route('GET', '/api/stats', () => {
    const runs = listSearchRuns(20).filter((r) => r.state !== 'running');
    const boards: Record<
      string,
      {
        runs: number;
        ok: number;
        empty: number;
        blocked: number;
        failed: number;
        jobs: number;
      }
    > = {};
    for (const run of runs) {
      for (const report of ('sources' in run.progress
        ? run.progress.sources
        : []) ?? []) {
        const b = (boards[report.id] ??= {
          runs: 0,
          ok: 0,
          empty: 0,
          blocked: 0,
          failed: 0,
          jobs: 0,
        });
        b.runs++;
        b.jobs += report.jobs;
        if (report.status in b)
          b[report.status as 'ok' | 'empty' | 'blocked' | 'failed']++;
      }
    }
    const profile = getProfile();
    const targets = listTargets();
    const samples = profile ? collectSamples(targets, profile) : [];
    return {
      body: {
        sources: outcomesBySource(),
        targets: outcomesByTarget(),
        words: wordStats(),
        boardRuns: { runs: runs.length, boards },
        labels: {
          ...Object.fromEntries(listSources().map((s) => [s.id, s.label])),
          link: 'Added from a link',
        },
        scoring: {
          defaults: DET_WEIGHTS,
          learned: getLearnedWeights(),
          positives: samples.filter((s) => s.positive).length,
          negatives: samples.filter((s) => !s.positive).length,
          minEach: MIN_EACH,
        },
      },
    };
  }),

  route('POST', '/api/scoring/learn', async () => {
    const profile = getProfile();
    if (!profile)
      throw new ApiError(409, 'profile_missing', 'Upload your master CV first');
    const targets = listTargets();
    const learned = learnWeights(collectSamples(targets, profile));
    if (!learned) {
      throw new ApiError(
        409,
        'not_enough_ratings',
        `Rate at least ${MIN_EACH} jobs you like and ${MIN_EACH} you would not take first`,
      );
    }
    setLearnedWeights({
      weights: learned.weights,
      positives: learned.positives,
      negatives: learned.negatives,
      learnedAt: new Date().toISOString(),
    });
    for (const target of targets)
      await scoreTarget(target, profile, { llm: null, llmTopN: 0 });
    return { body: learned };
  }),

  route('PUT', '/api/scoring/weights', async ({ body }) => {
    const weights = parseWeights(body);
    setLearnedWeights({
      weights,
      positives: 0,
      negatives: 0,
      learnedAt: new Date().toISOString(),
      manual: true,
    });
    const profile = getProfile();
    if (profile) {
      for (const target of listTargets())
        await scoreTarget(target, profile, { llm: null, llmTopN: 0 });
    }
    return { body: { weights } };
  }),

  route('DELETE', '/api/scoring/learn', async () => {
    setLearnedWeights(null);
    const profile = getProfile();
    if (profile) {
      for (const target of listTargets())
        await scoreTarget(target, profile, { llm: null, llmTopN: 0 });
    }
    return { status: 204, body: null };
  }),

  route('POST', '/api/capture', async ({ body }) => {
    const { source, cards } = parseCapture(body);
    const results = await captureJobs(source, cards);
    const count = (state: string) =>
      results.filter((r) => r.state === state).length;
    const described = cards.filter(
      (c) => (c.description ?? '').length > 0,
    ).length;
    console.log(
      `capture ${source}: ${cards.length} jobs (${described} with description): ${count('new')} new, ${count('known')} known, ${count('skipped')} skipped`,
    );
    return { body: { results } };
  }),

  route('GET', '/api/launchpad', () => {
    const search = getSettings().search;
    return {
      body: {
        links: launchLinks(listTargets(), search.country, search.hoursOld),
      },
    };
  }),

  route('GET', '/api/searches', ({ query }) => ({
    body: listSearchRuns(intParam(query, 'limit', 10, 1, 50)),
  })),
  route('GET', '/api/searches/:id', ({ params }) => {
    const run = getSearchRun(parseId(params.id));
    if (!run) {
      throw new ApiError(
        404,
        'search_not_found',
        `Search ${params.id} not found`,
      );
    }
    return { body: run };
  }),

  // Jobs
  route('GET', '/api/jobs', ({ query }) => {
    const archived = query.get('status') === 'archived';
    const status = archived ? null : query.get('status');
    if (
      status !== null &&
      !['new', 'interested', 'skipped', 'applied'].includes(status)
    ) {
      throw new ApiError(
        400,
        'invalid_query',
        '"status" must be new, interested, skipped, applied, or archived',
      );
    }
    const sort = query.get('sort') ?? 'score';
    if (!['score', 'date', 'pay', 'remote', 'applied'].includes(sort)) {
      throw new ApiError(
        400,
        'invalid_query',
        '"sort" must be score, date, pay, remote or applied',
      );
    }
    const minScoreRaw = query.get('minScore');
    const minScore = minScoreRaw === null ? undefined : Number(minScoreRaw);
    if (minScore !== undefined && !Number.isFinite(minScore)) {
      throw new ApiError(400, 'invalid_query', '"minScore" must be a number');
    }
    const regions = new Map(
      listTargets().map((t) => [t.id, t.remoteRegions] as const),
    );
    return {
      body: listJobs(
        {
          targetId: query.get('target') ?? undefined,
          status: (status as JobStatusValue | null) ?? undefined,
          minScore,
          archived,
          search: (query.get('search') ?? '').slice(0, 200),
          // "home": only jobs based in the user's country.
          ...(query.get('place') === 'home'
            ? {
                keep: (
                  (city) => (job: StoredJob) =>
                    inHomeCountry(job.location ?? '', city)
                )(getSettings().search.city),
              }
            : {}),
          sort: sort as JobSort,
          limit: intParam(query, 'limit', 50, 1, 200),
          offset: intParam(query, 'offset', 0, 0, 1_000_000),
        },
        (job, targetId) => {
          const pay = payFacts(job);
          return {
            eligibility: remoteEligibility(job, regions.get(targetId) ?? []),
            workMode: workMode(job) ?? '',
            pay: pay.text ?? '',
            payCurrency: pay.currency ?? '',
            payForeign: pay.foreign ? 'yes' : '',
          };
        },
      ),
    };
  }),
  // A job from a link: read it, then save it once the user has checked it.
  route('POST', '/api/jobs/read', async ({ body }) => {
    const o = asObject(body);
    return {
      body: await readJobLink({ url: o.url, text: o.text }, tryGetLLM('cheap')),
    };
  }),
  route('POST', '/api/jobs', async ({ body }) => ({
    status: 201,
    body: await addJob(asObject(body), tryGetLLM('cheap')),
  })),
  route('GET', '/api/jobs/counts', ({ query }) => ({
    body: countJobs(query.get('target') || undefined),
  })),
  route('GET', '/api/jobs/:id', ({ params }) => {
    const job = requireJob(parseId(params.id));
    const scores = getJobScores(job.id);
    return {
      body: {
        job,
        status: getJobStatus(job.id),
        scores,
        // The same facts the list shows, worked out from the full text.
        facts: {
          workMode: workMode(job) ?? null,
          pay: payFacts(job).text ?? null,
          eligibility: remoteEligibility(
            job,
            listTargets().find((t) => t.id === scores[0]?.targetId)
              ?.remoteRegions ?? [],
          ),
        },
        documents: listDocuments(job.id),
        copies: listCopies(job.id),
        archived: isArchived(job.id),
        application: getApplication(job.id),
      },
    };
  }),
  route('PATCH', '/api/jobs/:id', ({ params, body }) => {
    const job = requireJob(parseId(params.id));
    const o = asObject(body);
    const current = getJobStatus(job.id);

    if (
      o.status !== undefined &&
      !['new', 'interested', 'skipped', 'applied'].includes(o.status as string)
    ) {
      throw new ApiError(
        400,
        'invalid_body',
        '"status" must be new, interested, skipped, or applied',
      );
    }
    if (o.rating !== undefined && ![-1, 0, 1].includes(o.rating as number)) {
      throw new ApiError(400, 'invalid_body', '"rating" must be -1, 0, or 1');
    }
    if (o.notes !== undefined && typeof o.notes !== 'string') {
      throw new ApiError(400, 'invalid_body', '"notes" must be a string');
    }
    if (o.archived !== undefined && o.archived !== false) {
      throw new ApiError(400, 'invalid_body', '"archived" can only be false');
    }
    if (o.archived === false) restoreJob(job.id);

    const next = {
      status: (o.status as JobStatusValue | undefined) ?? current.status,
      rating: (o.rating as -1 | 0 | 1 | undefined) ?? current.rating,
      notes: (o.notes as string | undefined) ?? current.notes,
    };
    setJobStatus(job.id, next);
    return { body: next };
  }),

  // Application log
  route('GET', '/api/applications', () => ({ body: listApplications() })),
  route('PATCH', '/api/jobs/:id/application', ({ params, body }) => {
    const job = requireJob(parseId(params.id));
    const current = getApplication(job.id);
    if (!current || getJobStatus(job.id).status !== 'applied') {
      throw new ApiError(
        409,
        'not_applied',
        'Mark the job as applied before recording its application',
      );
    }
    const o = asObject(body);
    if (o.stage !== undefined && !STAGES.includes(o.stage as Stage)) {
      throw new ApiError(
        400,
        'invalid_body',
        `"stage" must be one of ${STAGES.join(', ')}`,
      );
    }
    if (o.appliedOn !== undefined && !isDay(o.appliedOn)) {
      throw new ApiError(
        400,
        'invalid_body',
        '"appliedOn" must be a date, YYYY-MM-DD',
      );
    }
    const documents = listDocuments(job.id);
    const documentId = (
      field: 'resumeDocumentId' | 'coverLetterDocumentId',
      kind: 'resume' | 'cover_letter',
    ): number | null => {
      const value = o[field];
      if (value === undefined) return current[field];
      if (value === null) return null;
      const found = documents.find((d) => d.id === value && d.kind === kind);
      if (!found) {
        throw new ApiError(
          400,
          'invalid_body',
          `"${field}" must be null or a saved ${kind} of this job`,
        );
      }
      return found.id;
    };
    updateApplication(job.id, {
      appliedOn: (o.appliedOn as string | undefined) ?? current.appliedOn,
      stage: (o.stage as Stage | undefined) ?? current.stage,
      resumeDocumentId: documentId('resumeDocumentId', 'resume'),
      coverLetterDocumentId: documentId(
        'coverLetterDocumentId',
        'cover_letter',
      ),
    });
    return { body: getApplication(job.id) };
  }),

  // Form filling (browser extension)
  route('GET', '/api/forms/answers', () => ({ body: getFormAnswers() })),
  route('PUT', '/api/forms/answers', ({ body }) => {
    setFormAnswers(parseAnswers(body));
    return { body: getFormAnswers() };
  }),
  route('POST', '/api/forms/answers', ({ body }) => {
    setFormAnswers(withAnswer(body));
    return { status: 201, body: { saved: true } };
  }),
  // Answers worked out from the profile for the Form answers page. Saves nothing.
  route('POST', '/api/forms/answers/prefill', async ({ body }) => {
    const { questions, suggest } = asObject(body);
    if (
      !Array.isArray(questions) ||
      (questions.length === 0 && suggest !== true) ||
      questions.length > MAX_PREFILL_QUESTIONS ||
      questions.some((q) => typeof q !== 'string' || q.trim().length < 3)
    ) {
      throw new ApiError(
        400,
        'invalid_questions',
        `"questions" must be a list of 1 to ${MAX_PREFILL_QUESTIONS} questions`,
      );
    }
    const profile = getProfile();
    if (!profile) {
      throw new ApiError(
        409,
        'profile_missing',
        'Build your profile under Your CV first',
      );
    }
    const llm = getLLM('cheap');
    console.log(
      `Form answers: the model is answering ${questions.length} questions from your profile`,
    );
    try {
      return {
        body: await prefillAnswers(
          llm,
          profile.masterCv,
          questions as string[],
          suggest === true,
        ),
      };
    } catch (error) {
      throw new ApiError(
        502,
        'llm_failed',
        error instanceof Error ? error.message : 'LLM request failed',
      );
    }
  }),
  route('POST', '/api/forms/jobs', ({ body }) => {
    const { url } = asObject(body);
    return { body: jobsForPage(typeof url === 'string' ? url : '') };
  }),
  route('POST', '/api/forms/match', ({ body }) => {
    const { jobId, fields, filled } = asObject(body);
    const job = jobId == null ? null : requireJob(parseId(String(jobId)));
    const parsed = parseFields(fields);
    console.log(
      `Form: filling ${parsed.length} fields${job ? ` for "${job.title}"` : ''}`,
    );
    return { body: fillForm(parsed, job, parseFilled(filled)) };
  }),
  route('POST', '/api/forms/recognize', async ({ body }) => {
    const fields = parseFields(asObject(body).fields);
    console.log(`Form: the model is reading ${fields.length} unclear fields`);
    try {
      return {
        body: await recognizeForm(fields, tryGetLLM('cheap')),
      };
    } catch (error) {
      throw new ApiError(
        502,
        'llm_failed',
        error instanceof Error ? error.message : 'LLM request failed',
      );
    }
  }),
  route('POST', '/api/forms/draft', async ({ body }) => {
    const { jobId, questions, language } = asObject(body);
    const pageLanguage =
      typeof language === 'string' && /^[a-z]{2}(-\w+)?$/i.test(language)
        ? language
        : '';
    const job = requireJob(parseId(String(jobId)));
    const parsed = parseQuestions(questions);
    const llm = getLLM('strong');
    console.log(`Form: writing ${parsed.length} answers for "${job.title}"`);
    try {
      return {
        body: { answers: await draftForm(job, parsed, llm, pageLanguage) },
      };
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        502,
        'llm_failed',
        error instanceof Error ? error.message : 'LLM request failed',
      );
    }
  }),
  route('POST', '/api/jobs/:id/files', async ({ params }) => ({
    body: await applicationFiles(requireJob(parseId(params.id)), htmlToPdf),
  })),
  route(
    'POST',
    '/api/jobs/:id/documents/:documentId/pdf',
    async ({ params }) => {
      const job = requireJob(parseId(params.id));
      const documentId = parseId(params.documentId);
      const document = listDocuments(job.id).find(
        (d) => d.id === documentId && d.kind !== 'prompt',
      );
      if (!document) {
        throw new ApiError(404, 'not_found', 'This job has no such document');
      }
      try {
        return { body: await documentFile(job, document, htmlToPdf) };
      } catch (error) {
        if (error instanceof ApiError) throw error;
        throw new ApiError(
          502,
          'pdf_failed',
          error instanceof Error ? error.message : 'The PDF could not be made',
        );
      }
    },
  ),

  // Apply helper
  route('POST', '/api/jobs/:id/prompt', ({ params, body }) => {
    const job = requireJob(parseId(params.id));
    const kind = parseKind(
      body === undefined ? undefined : asObject(body).kind,
      'both',
    );
    const asFile = body === undefined ? true : asObject(body).asFile !== false;
    const prompt = buildApplicationPrompt(
      requireProfile().masterCv,
      job,
      kind,
      asFile,
      { euCitizenship: getFormAnswers().euCitizenship },
    );
    const document = insertDocument(job.id, 'prompt', prompt, null);
    return { body: { prompt, document } };
  }),
  route('POST', '/api/jobs/:id/tailor', async ({ params, body }) => {
    const job = requireJob(parseId(params.id));
    const kind = parseKind(asObject(body).kind, undefined);
    if (kind === 'both') {
      throw new ApiError(
        400,
        'invalid_body',
        '"kind" must be resume or cover_letter',
      );
    }
    const requestedModel = asObject(body).modelId;
    if (requestedModel !== undefined && typeof requestedModel !== 'string') {
      throw new ApiError(400, 'invalid_body', '"modelId" must be a string');
    }
    const llm =
      requestedModel === undefined
        ? tryGetLLM('strong')
        : providerFor(findModel(requestedModel));
    if (!llm) {
      throw new ApiError(
        409,
        'llm_not_configured',
        'No writing model is set. Use the exported prompt, or add one in settings',
      );
    }
    const { masterCv } = requireProfile();
    try {
      const document = await draftDocument(masterCv, job, kind, llm);
      return { body: { document } };
    } catch (error) {
      throw new ApiError(
        502,
        'llm_failed',
        error instanceof Error ? error.message : 'LLM request failed',
      );
    }
  }),

  // Interview practice
  route('GET', '/api/jobs/:id/interviews', ({ params }) => ({
    body: listInterviews(requireJob(parseId(params.id)).id).map((i) => ({
      id: i.id,
      kind: i.kind,
      questions: i.questions.length,
      answered: i.questions.filter((q) => q.answer !== null).length,
      kept: i.questions.filter((q) => q.kept !== null).length,
      createdAt: i.createdAt,
      finishedAt: i.finishedAt,
    })),
  })),
  route('POST', '/api/jobs/:id/interviews', async ({ params, body }) => ({
    status: 201,
    body: await startInterview(parseId(params.id), asObject(body)),
  })),
  route('GET', '/api/interviews/:id', ({ params }) => ({
    body: viewInterview(parseId(params.id)),
  })),
  route('POST', '/api/interviews/:id/answers', async ({ params, body }) => ({
    body: await answerInterview(parseId(params.id), asObject(body)),
  })),
  route('POST', '/api/interviews/:id/finish', async ({ params }) => ({
    body: await finishInterview(parseId(params.id)),
  })),
  route('POST', '/api/interviews/:id/retry', async ({ params, body }) => ({
    body: await retryAnswer(parseId(params.id), asObject(body)),
  })),
  route('PUT', '/api/interviews/:id/kept', ({ params, body }) => ({
    body: keepAnswer(parseId(params.id), asObject(body)),
  })),
  route('DELETE', '/api/interviews/:id', ({ params }) => {
    if (!deleteInterview(parseId(params.id))) {
      throw new ApiError(
        404,
        'interview_not_found',
        'That practice no longer exists',
      );
    }
    return { status: 204, body: null };
  }),
];

function parseKind(
  value: unknown,
  fallback: ApplicationKind | undefined,
): ApplicationKind {
  if (value === undefined && fallback) {
    return fallback;
  }
  if (value === 'resume' || value === 'cover_letter' || value === 'both') {
    return value;
  }
  throw new ApiError(
    400,
    'invalid_body',
    '"kind" must be resume, cover_letter, or both',
  );
}
