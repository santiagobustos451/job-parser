-- Which search word (and place) found each job, for per-word stats.
-- search_words: per run, board, word and place: jobs the board returned,
-- jobs some target kept, and jobs that were new. query '' = a feed with no
-- search word (RemoteOK, We Work Remotely, company boards...).
CREATE TABLE IF NOT EXISTS search_words (
  search_id INTEGER NOT NULL REFERENCES searches(id),
  source TEXT NOT NULL,
  query TEXT NOT NULL,
  location TEXT NOT NULL,
  fetched INTEGER NOT NULL,
  kept INTEGER NOT NULL,
  new INTEGER NOT NULL,
  PRIMARY KEY (search_id, source, query, location)
);

-- Saved jobs and the words that found them (a job can be found by several).
CREATE TABLE IF NOT EXISTS job_words (
  job_id INTEGER NOT NULL REFERENCES jobs(id),
  source TEXT NOT NULL,
  query TEXT NOT NULL,
  location TEXT NOT NULL,
  first_search_id INTEGER REFERENCES searches(id),
  PRIMARY KEY (job_id, source, query, location)
);
CREATE INDEX IF NOT EXISTS idx_job_words_query ON job_words (source, query);
