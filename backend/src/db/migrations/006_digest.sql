-- When a job was included in (or passed over by) a notification digest.
-- NULL = not yet considered for one.
ALTER TABLE jobs ADD COLUMN digested_at TEXT;
