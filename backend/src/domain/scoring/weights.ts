/** Deterministic score components. Must sum to 100. */
export const DET_WEIGHTS = {
  title: 35,
  keywords: 20,
  skills: 15,
  recency: 20,
  location: 10,
} as const;

/**
 * Final rank = det * deterministic + llm * the model's rating. The model reads the
 * whole posting (years asked for, seniority), which keywords cannot judge, so it
 * decides. Migration 011 repeats these numbers; a change needs a new migration.
 */
export const RANK_SHARES = { det: 0.2, llm: 0.8 } as const;
/** Stands in for the rating of a job the model has not read yet, when there is a model. */
export const UNRATED_FIT = 50;

/** A job that needs a move abroad is kept only from this rank up. */
export const MOVE_MIN_RANK = 75;
/** Jobs needing a move that the model rates per target, besides the `llmTopN` others. */
export const MOVE_TOP_N = 25;

export const DESCRIPTION_CHARS_FOR_LLM = 6000;
