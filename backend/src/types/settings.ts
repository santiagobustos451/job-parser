export type LlmConfig = {
  baseUrl: string;
  model: string;
  apiKey: string;
};

/** A saved model. The label is derived from the address and model name. */
export type LlmModel = LlmConfig & {
  id: string;
  label: string;
  /** Whether it reads pictures: found out by its test or its first use. Null = not known yet. */
  images: boolean | null;
};

export type LlmSlots = { cheap: string | null; strong: string | null };

export type SearchSettings = {
  platforms: string[];
  country: string;
  /** The city the user lives in, for office jobs near them. Empty = not said. */
  city: string;
  resultsWanted: number;
  hoursOld: number;
  /** How many top jobs per target get a cheap-LLM fit score. */
  llmTopN: number;
  /** Result pages read per query by browser-driven sources. */
  maxPagesPerQuery: number;
  /** Most search words one board gets per run (taken in turns from the targets and languages). */
  maxQueries: number;
  /** Company job boards to read, like "greenhouse:gitlab", "lever:toptal", "ashby:ramp". */
  companyBoards: string[];
};

export type BrowserSettings = {
  /** Chromium/Chrome binary. Null = look for an installed one. */
  executablePath: string | null;
  /** Which display the window opens on. */
  screen: 'secondary' | 'primary' | number;
  /** Leave the window open after a search finishes. */
  keepOpen: boolean;
};

export type NotifySettings = {
  /** Telegram bot token. Never returned by the API. */
  telegramToken: string;
  telegramChatId: string;
  /** Most jobs in one digest. */
  digestSize: number;
  /** Jobs ranked below this are left out of the digest. */
  minScore: number;
};

export type PrivacySettings = {
  /** Let the profile builder send emails, phone numbers and links to the model. */
  shareContactDetails: boolean;
};

export type Settings = {
  llmModels: LlmModel[];
  llmSlots: LlmSlots;
  /** The models the slots point to, or null when the slot is empty. */
  llmCheap: LlmModel | null;
  llmStrong: LlmModel | null;
  search: SearchSettings;
  browser: BrowserSettings;
  notify: NotifySettings;
  privacy: PrivacySettings;
};
