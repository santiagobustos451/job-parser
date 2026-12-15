-- Cross-source duplicates: the same posting seen on several boards (or once per
-- city on LinkedIn). dedupe_key = normalized company + title, filled in by code.
-- duplicate_of points to the first row with that key; duplicates are hidden.
ALTER TABLE jobs ADD COLUMN dedupe_key TEXT;
ALTER TABLE jobs ADD COLUMN duplicate_of INTEGER REFERENCES jobs(id);
CREATE INDEX IF NOT EXISTS idx_jobs_dedupe_key ON jobs (dedupe_key);
CREATE INDEX IF NOT EXISTS idx_jobs_duplicate_of ON jobs (duplicate_of);
