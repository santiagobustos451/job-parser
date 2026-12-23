import { EMPTY_ANSWERS } from '../../domain/forms/match.ts';
import { setHomeCountry } from '../../domain/countries.ts';
import type { FormAnswers } from '../../domain/forms/match.ts';
import { getDb, transaction } from '../client.ts';
import { modelLabel } from '../../llm/label.ts';
import type {
  BackupSettings,
  BrowserSettings,
  LastBackup,
  NetworkSettings,
  PairedDevice,
  LlmConfig,
  LlmModel,
  LlmSlots,
  NotifySettings,
  PrivacySettings,
  SearchSettings,
  Settings,
} from '../../types/settings.ts';

export const defaultSearchSettings: SearchSettings = {
  platforms: ['indeed'],
  country: 'Argentina',
  city: '',
  resultsWanted: 20,
  hoursOld: 72,
  llmTopN: 15,
  maxPagesPerQuery: 3,
  maxQueries: 16,
  companyBoards: [],
};

export const defaultBrowserSettings: BrowserSettings = {
  executablePath: null,
  screen: 'secondary',
  keepOpen: false,
};

export const defaultNotifySettings: NotifySettings = {
  telegramToken: '',
  telegramChatId: '',
  digestSize: 5,
  minScore: 50,
};

export const defaultPrivacySettings: PrivacySettings = {
  shareContactDetails: false,
};

export const defaultBackupSettings: BackupSettings = {
  folder: '',
  keep: 10,
};

function readKey<T>(key: string): T | null {
  const row = getDb()
    .prepare('SELECT value FROM settings WHERE key = ?')
    .get(key) as { value: string } | undefined;
  return row ? (JSON.parse(row.value) as T) : null;
}

function writeKey(key: string, value: unknown): void {
  getDb()
    .prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    )
    .run(key, JSON.stringify(value));
}

function deleteKey(key: string): void {
  getDb().prepare('DELETE FROM settings WHERE key = ?').run(key);
}

type StoredModel = LlmConfig & { id: string; images?: boolean | null };

const EMPTY_SLOTS: LlmSlots = { cheap: null, strong: null };

/**
 * Turns the old `llm.cheap` / `llm.strong` keys into the model library, once.
 * Identical configs become one model used by both slots.
 */
function convertLegacyModels(): void {
  if (readKey('llm.models') !== null) {
    return;
  }
  const cheap = readKey<LlmConfig>('llm.cheap');
  const strong = readKey<LlmConfig>('llm.strong');
  if (!cheap && !strong) {
    return;
  }
  transaction(() => {
    const models: StoredModel[] = [];
    const slots: LlmSlots = { ...EMPTY_SLOTS };
    for (const [slot, config] of [
      ['cheap', cheap],
      ['strong', strong],
    ] as const) {
      if (!config) continue;
      let existing = models.find(
        (m) =>
          m.baseUrl === config.baseUrl &&
          m.model === config.model &&
          m.apiKey === config.apiKey,
      );
      if (!existing) {
        existing = { id: newModelId(models, config), ...config };
        models.push(existing);
      }
      slots[slot] = existing.id;
    }
    writeKey('llm.models', models);
    writeKey('llm.slots', slots);
    deleteKey('llm.cheap');
    deleteKey('llm.strong');
  });
}

/** A stable id from the label, made unique among `models`. */
export function newModelId(
  models: { id: string }[],
  config: LlmConfig,
): string {
  const base =
    modelLabel(config.baseUrl, config.model)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'model';
  let id = base;
  for (let n = 2; models.some((m) => m.id === id); n++) {
    id = `${base}-${n}`;
  }
  return id;
}

function toModel(stored: StoredModel): LlmModel {
  return {
    ...stored,
    label: modelLabel(stored.baseUrl, stored.model),
    images: stored.images ?? null,
  };
}

export function listModels(): LlmModel[] {
  convertLegacyModels();
  return (readKey<StoredModel[]>('llm.models') ?? []).map(toModel);
}

export function getLlmSlots(): LlmSlots {
  convertLegacyModels();
  return { ...EMPTY_SLOTS, ...readKey<Partial<LlmSlots>>('llm.slots') };
}

/** Replaces the library. Slots that point to a model that is gone become null. */
export function saveModels(models: StoredModel[]): void {
  transaction(() => {
    writeKey('llm.models', models);
    const slots = getLlmSlots();
    const ids = new Set(models.map((m) => m.id));
    writeKey('llm.slots', {
      cheap: slots.cheap && ids.has(slots.cheap) ? slots.cheap : null,
      strong: slots.strong && ids.has(slots.strong) ? slots.strong : null,
    });
  });
}

/** Remembers whether a saved model reads pictures. */
export function setModelImages(id: string, images: boolean): void {
  const models = readKey<StoredModel[]>('llm.models') ?? [];
  writeKey(
    'llm.models',
    models.map((m) => (m.id === id ? { ...m, images } : m)),
  );
}

export function setLlmSlots(slots: LlmSlots): void {
  writeKey('llm.slots', slots);
}

export function getSettings(): Settings {
  const llmModels = listModels();
  const llmSlots = getLlmSlots();
  const byId = (id: string | null) =>
    llmModels.find((m) => m.id === id) ?? null;
  return {
    llmModels,
    llmSlots,
    llmCheap: byId(llmSlots.cheap),
    llmStrong: byId(llmSlots.strong),
    search: {
      ...defaultSearchSettings,
      ...readKey<Partial<SearchSettings>>('search'),
    },
    browser: {
      ...defaultBrowserSettings,
      ...readKey<Partial<BrowserSettings>>('browser'),
    },
    notify: {
      ...defaultNotifySettings,
      ...readKey<Partial<NotifySettings>>('notify'),
    },
    privacy: {
      ...defaultPrivacySettings,
      ...readKey<Partial<PrivacySettings>>('privacy'),
    },
    backup: {
      ...defaultBackupSettings,
      ...readKey<Partial<BackupSettings>>('backup'),
    },
  };
}

export function setSearchSettings(search: SearchSettings): void {
  writeKey('search', search);
  loadHomeCountry();
}

/** The country the user chose, or null before they did. */
export function chosenCountry(): string | null {
  return readKey<Partial<SearchSettings>>('search')?.country ?? null;
}

/** Tells the rules where the user lives. Call it when a program starts. */
export function loadHomeCountry(): void {
  setHomeCountry(chosenCountry());
}

export function setBrowserSettings(browser: BrowserSettings): void {
  writeKey('browser', browser);
}

export function setNotifySettings(notify: NotifySettings): void {
  writeKey('notify', notify);
}

export function setPrivacySettings(privacy: PrivacySettings): void {
  writeKey('privacy', privacy);
}

export const defaultNetworkSettings: NetworkSettings = {
  enabled: false,
  port: 3002,
};

export function getNetworkSettings(): NetworkSettings {
  return {
    ...defaultNetworkSettings,
    ...readKey<Partial<NetworkSettings>>('network'),
  };
}

export function setNetworkSettings(network: NetworkSettings): void {
  writeKey('network', network);
}

/** The pairing code other devices type once, or null before one was made. */
export function getPairingCode(): string | null {
  return readKey<string>('network.code');
}

export function setPairingCode(code: string): void {
  writeKey('network.code', code);
}

export function getPairedDevices(): PairedDevice[] {
  return readKey<PairedDevice[]>('network.devices') ?? [];
}

export function setPairedDevices(devices: PairedDevice[]): void {
  writeKey('network.devices', devices);
}

export function setBackupSettings(backup: BackupSettings): void {
  writeKey('backup', backup);
}

export function getLastBackup(): LastBackup | null {
  return readKey<LastBackup>('backup.last');
}

export function setLastBackup(last: LastBackup): void {
  writeKey('backup.last', last);
}

/** Where the person said Claude Code is, or null to look for it. */
export function getClaudePath(): string | null {
  return readKey<string>('claude.path');
}

export function setClaudePath(path: string | null): void {
  if (path) writeKey('claude.path', path);
  else deleteKey('claude.path');
}

/** Answers for application forms. */
export function getFormAnswers(): FormAnswers {
  const { salaryArs, ...saved } =
    readKey<Partial<FormAnswers> & { salaryArs?: string }>('form.answers') ??
    {};
  // Until 1.1.0 the local amount was always in Argentine pesos.
  const pesos = salaryArs && { salaryLocal: salaryArs, salaryCurrency: 'ARS' };
  return { ...EMPTY_ANSWERS, ...pesos, ...saved };
}

export function setFormAnswers(answers: FormAnswers): void {
  writeKey('form.answers', answers);
}

/** Drafts asked for from Telegram and not finished, oldest first. Survives a restart. */
export type DraftQueue = {
  /** The pinned message that shows the queue. */
  messageId: number | null;
  items: { jobId: number; language: string; focus: string }[];
};

export function getDraftQueue(): DraftQueue {
  return readKey<DraftQueue>('bot.queue') ?? { messageId: null, items: [] };
}

export function setDraftQueue(queue: DraftQueue): void {
  writeKey('bot.queue', queue);
}

/** Keyword-score weights learned from the user's ratings or set by hand, or null for the defaults. */
export type LearnedWeights = {
  weights: Record<
    'title' | 'keywords' | 'skills' | 'recency' | 'location',
    number
  >;
  positives: number;
  negatives: number;
  learnedAt: string;
  /** Set by the user in Stats instead of learned; `learnedAt` is then when they saved them. */
  manual?: boolean;
};

export function getLearnedWeights(): LearnedWeights | null {
  return readKey<LearnedWeights>('scoring.weights');
}

export function setLearnedWeights(value: LearnedWeights | null): void {
  if (value) writeKey('scoring.weights', value);
  else deleteKey('scoring.weights');
}
