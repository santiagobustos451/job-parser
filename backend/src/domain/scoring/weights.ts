/** Deterministic score components. Must sum to 100. */
export const DET_WEIGHTS = {
  title: 35,
  keywords: 20,
  skills: 15,
  recency: 20,
  location: 10,
} as const;

/** Final rank = DET_SHARE * deterministic + LLM_SHARE * llm (when an LLM score exists). */
export const RANK_SHARES = { det: 0.4, llm: 0.6 } as const;

/** A job that needs a move abroad is kept only from this rank up. */
export const MOVE_MIN_RANK = 75;
/** Jobs needing a move that the model rates per target, besides the `llmTopN` others. */
export const MOVE_TOP_N = 25;

export const DESCRIPTION_CHARS_FOR_LLM = 6000;
