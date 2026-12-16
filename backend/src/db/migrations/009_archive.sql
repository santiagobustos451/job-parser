-- Archived jobs stay saved but are hidden from matches, scoring and the digest.
-- last_found_at: last time a search or the user's browsing found the posting
-- still current; it keeps a job from being archived as old.
ALTER TABLE jobs ADD COLUMN archived_at TEXT;
ALTER TABLE jobs ADD COLUMN last_found_at TEXT;
