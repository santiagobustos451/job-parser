ALTER TABLE jobs ADD COLUMN salary_min REAL;
ALTER TABLE jobs ADD COLUMN salary_max REAL;
ALTER TABLE jobs ADD COLUMN salary_currency TEXT;
ALTER TABLE jobs ADD COLUMN salary_interval TEXT;

CREATE TABLE settings (
    key             TEXT PRIMARY KEY,
    value           TEXT NOT NULL
);

-- Single user: exactly one master CV row.
CREATE TABLE profile (
    id              INTEGER PRIMARY KEY CHECK (id = 1),
    master_cv       TEXT NOT NULL,
    hash            TEXT NOT NULL,
    updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE targets (
    id                        TEXT PRIMARY KEY,
    name                      TEXT NOT NULL,
    description               TEXT NOT NULL DEFAULT '',
    search_terms              TEXT NOT NULL DEFAULT '[]',
    preferred_keywords        TEXT NOT NULL DEFAULT '[]',
    excluded_title_keywords   TEXT NOT NULL DEFAULT '[]',
    queries                   TEXT NOT NULL DEFAULT '[]',
    remote_policy             TEXT NOT NULL DEFAULT 'remote_ok'
                              CHECK (remote_policy IN ('remote_ok', 'remote_only', 'onsite_only')),
    remote_regions            TEXT NOT NULL DEFAULT '[]',
    onsite_cities             TEXT NOT NULL DEFAULT '[]',
    allow_unspecified_remote  INTEGER NOT NULL DEFAULT 1,
    enabled                   INTEGER NOT NULL DEFAULT 1,
    created_at                TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at                TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE job_targets (
    job_id            INTEGER NOT NULL,
    target_id         TEXT NOT NULL,
    det_score         REAL,
    llm_score         REAL,
    llm_reason        TEXT,
    scored_with_hash  TEXT,
    rank              REAL,
    created_at        TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (job_id, target_id)
);

CREATE INDEX idx_job_targets_target_rank ON job_targets (target_id, rank DESC);

-- Backfill from the legacy jobs.target_profile_ids JSON column (now unused).
INSERT OR IGNORE INTO job_targets (job_id, target_id)
    SELECT j.id, v.value FROM jobs j, json_each(j.target_profile_ids) v;

CREATE TABLE job_status (
    job_id          INTEGER PRIMARY KEY,
    status          TEXT NOT NULL DEFAULT 'new'
                    CHECK (status IN ('new', 'interested', 'skipped', 'applied')),
    rating          INTEGER NOT NULL DEFAULT 0 CHECK (rating IN (-1, 0, 1)),
    notes           TEXT NOT NULL DEFAULT '',
    updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE searches (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    started_at      TEXT NOT NULL DEFAULT (datetime('now')),
    finished_at     TEXT,
    state           TEXT NOT NULL DEFAULT 'running'
                    CHECK (state IN ('running', 'done', 'failed')),
    progress        TEXT NOT NULL DEFAULT '{}',
    error           TEXT
);

CREATE TABLE documents (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    job_id          INTEGER NOT NULL,
    kind            TEXT NOT NULL CHECK (kind IN ('prompt', 'resume', 'cover_letter')),
    content         TEXT NOT NULL,
    model           TEXT,
    created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_documents_job ON documents (job_id);
