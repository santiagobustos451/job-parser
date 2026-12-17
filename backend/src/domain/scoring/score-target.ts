import type { LLMProvider } from '../../llm/provider.ts';
import {
  archiveJobs,
  getJobScores,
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
import { needsMove } from '../filters/eligibility.ts';
import { DET_WEIGHTS, MOVE_MIN_RANK, MOVE_TOP_N } from './weights.ts';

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
  /** Score only this job. */
  jobId?: number;
  /** Rate again even jobs that already have a fresh score. */
  force?: boolean;
  /**
   * Called when the jobs for the model are chosen and after each one:
   * how many it was given, and the counts so far.
   */
  onRating?: (queued: number, soFar: ScoreTargetResult) => void;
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

  const active = listTargetJobs(target.id).filter(
    (row) =>
      !row.archived &&
      (options.jobId === undefined || row.job.id === options.jobId),
  );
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
  const unrated = rows
    .filter((row) => row.status.status !== 'skipped')
    .filter((row) => options.force || row.freshLlm === null)
    .sort((a, b) => b.det - a.det);
  // Jobs abroad get places of their own, so they never take one from a job at home.
  const abroad = new Set(
    unrated.filter((row) => needsMove(row.job, target.remoteRegions)),
  );
  const candidates = [
    ...unrated.filter((row) => !abroad.has(row)).slice(0, options.llmTopN),
    ...[...abroad].slice(0, options.llmTopN > 0 ? MOVE_TOP_N : 0),
  ];

  options.onRating?.(candidates.length, result);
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
    options.onRating?.(candidates.length, result);
  }

  return result;
}

/**
 * Archives the targets' jobs that need a move abroad and are not good enough
 * for one. Call it after every target is scored: a job counts with its best
 * rank. `unrated` says what happens to jobs the model has not rated: `drop`
 * them (it had its chance), `keep` those a full rating would lift over the
 * bar, or judge them by `keywords` alone because there is no model.
 */
export function archiveWeakMoves(
  targets: Target[],
  unrated: 'drop' | 'keep' | 'keywords',
): number {
  const worth = (s: ReturnType<typeof getJobScores>[number]): number => {
    if (s.llmScore !== null || unrated === 'keywords') return s.rank ?? 0;
    return unrated === 'keep' ? computeRank(s.detScore ?? 0, 100) : 0;
  };
  const weak = new Set<number>();
  for (const target of targets) {
    for (const { job, archived } of listTargetJobs(target.id)) {
      if (archived || !needsMove(job, target.remoteRegions)) continue;
      const best = Math.max(...getJobScores(job.id).map(worth));
      if (best < MOVE_MIN_RANK) weak.add(job.id);
    }
  }
  return archiveJobs([...weak]);
}
