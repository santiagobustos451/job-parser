-- The model's rating now decides most of a job's rank (domain/scoring/weights.ts), and one from
-- before the CV or target changed is no longer ignored. Ranks saved by the old rule are redone.
UPDATE job_targets SET rank = round(0.2 * det_score + 0.8 * llm_score, 1)
WHERE det_score IS NOT NULL AND llm_score IS NOT NULL;

-- A job the model has not read waits in the middle, when there is a model to read it.
UPDATE job_targets SET rank = round(0.2 * det_score + 0.8 * 50, 1)
WHERE det_score IS NOT NULL AND llm_score IS NULL
  AND EXISTS (SELECT 1 FROM settings WHERE key = 'llm.slots' AND json_extract(value, '$.cheap') IS NOT NULL);
