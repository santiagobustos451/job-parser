-- How to apply for each job (worked out by domain/apply.ts; NULL = not looked at yet).
ALTER TABLE jobs ADD COLUMN apply_method TEXT;
ALTER TABLE jobs ADD COLUMN apply_url TEXT;
ALTER TABLE jobs ADD COLUMN apply_email TEXT;
ALTER TABLE jobs ADD COLUMN apply_system TEXT;

-- Log of sent applications. Documents are never edited, so their ids keep exactly what was sent.
CREATE TABLE applications (
    job_id                  INTEGER PRIMARY KEY,
    applied_on              TEXT NOT NULL,
    stage                   TEXT NOT NULL DEFAULT 'applied'
                            CHECK (stage IN ('applied', 'replied', 'interview', 'offer', 'rejected')),
    stage_changed_at        TEXT NOT NULL DEFAULT (datetime('now')),
    resume_document_id      INTEGER,
    cover_letter_document_id INTEGER
);

INSERT INTO applications (job_id, applied_on)
SELECT job_id, date(updated_at) FROM job_status WHERE status = 'applied';
