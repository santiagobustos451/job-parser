-- Interview practice for one job. `questions` and `review` are JSON (domain/interview.ts).
CREATE TABLE interviews (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    job_id            INTEGER NOT NULL,
    kind              TEXT NOT NULL CHECK (kind IN ('hr', 'technical', 'manager')),
    language          TEXT NOT NULL,
    feedback_language TEXT NOT NULL,
    model             TEXT NOT NULL,
    questions         TEXT NOT NULL,
    review            TEXT,
    created_at        TEXT NOT NULL DEFAULT (datetime('now')),
    finished_at       TEXT
);

CREATE INDEX idx_interviews_job ON interviews (job_id);
