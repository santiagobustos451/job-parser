import type { LLMProvider } from '../../llm/provider.ts';
import {
  listTargetJobs,
  setDetScore,
  setLlmScore,
} from '../../db/repos/jobs.ts';
import type { StoredProfile } from '../../db/repos/profile.ts';
import type { Target } from '../../types/target.ts';
import { cvSkills, cvSummary } from '../cv/summary.ts';
import { computeRank, scoreJob } from './deterministic.ts';
import { fitHash, scoreFit } from './llm-fit.ts';
import { getLearnedWeights } from '../../db/repos/settings.ts';
import { DET_WEIGHTS } from './weights.ts';

export type ScoreTargetResult = {
  scored: number;
  llmScored: number;
  llmFailed: number;
  errors: string[];
};

export type ScoreTargetOptions = {
  /** Null skips LLM scoring; ranks fall back to the deterministic score. */
  llm: LLMProvider | null;
  llmTopN: number;
  /** Rate again even jobs that already have a fresh score. */
  force?: boolean;
};

/**
 * Scores every job linked to the target deterministically, then asks the
 * cheap LLM about the best N that do not already have a fresh score, so a
 * backlog of unrated jobs clears over a few runs.
 */
export async function scoreTarget(
  target: Target,
  profile: StoredProfile,
  options: ScoreTargetOptions,
): Promise<ScoreTargetResult> {
  const result: ScoreTargetResult = {
    scored: 0,
    llmScored: 0,
    llmFailed: 0,
    errors: [],
  };
  const skills = cvSkills(profile.masterCv);
  const hash = fitHash(profile.hash, target);
  const weights = getLearnedWeights()?.weights ?? DET_WEIGHTS;

  const active = listTargetJobs(target.id).filter((row) => !row.archived);
  const rows = active.map((row) => {
    const det = scoreJob(row.job, target, skills, Date.now(), weights).score;
    const freshLlm = row.scoredWithHash === hash ? row.llmScore : null;
    return { ...row, det, freshLlm };
  });

  for (const row of rows) {
    setDetScore(
      row.job.id,
      target.id,
      row.det,
      computeRank(row.det, row.freshLlm),
    );
    result.scored++;
  }

  if (!options.llm) {
    return result;
  }

  const cvText = cvSummary(profile.masterCv);
  const candidates = rows
    .filter((row) => row.status.status !== 'skipped')
    .filter((row) => options.force || row.freshLlm === null)
    .sort((a, b) => b.det - a.det)
    .slice(0, options.llmTopN);

  for (const row of candidates) {
    try {
      const fit = await scoreFit(options.llm, cvText, target, row.job);
      setLlmScore(
        row.job.id,
        target.id,
        fit.score,
        fit.reason,
        hash,
        computeRank(row.det, fit.score),
        options.llm.label,
      );
      result.llmScored++;
    } catch (error) {
      result.llmFailed++;
      const message = error instanceof Error ? error.message : String(error);
      result.errors.push(`job ${row.job.id}: ${message}`);
    }
  }

  return result;
}
