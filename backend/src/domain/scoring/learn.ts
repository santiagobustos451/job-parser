// Learning from ratings: shift the keyword-score weights toward the parts that
// separate the jobs the user liked from the ones they turned down.
import { listTargetJobs } from '../../db/repos/jobs.ts';
import type { StoredProfile } from '../../db/repos/profile.ts';
import type { Target } from '../../types/target.ts';
import { cvSkills } from '../cv/summary.ts';
import { scoreJob } from './deterministic.ts';
import type { ScoreBreakdown } from './deterministic.ts';
import { DET_WEIGHTS } from './weights.ts';

export type Weights = Record<keyof ScoreBreakdown, number>;

export const MIN_EACH = 10;

export type Sample = { breakdown: ScoreBreakdown; positive: boolean };

export type Learned = {
  weights: Weights;
  positives: number;
  negatives: number;
  /** Per part: average share (0-1) among liked jobs minus among turned-down jobs. */
  separation: Weights;
};

const PARTS = Object.keys(DET_WEIGHTS) as (keyof ScoreBreakdown)[];

/** Liked: rated a good match, or marked interested/applied. Turned down: rated a poor match, or skipped. */
export function collectSamples(
  targets: Target[],
  profile: StoredProfile,
  now = Date.now(),
): Sample[] {
  const skills = cvSkills(profile.masterCv);
  const seen = new Set<number>();
  const samples: Sample[] = [];
  for (const target of targets) {
    for (const row of listTargetJobs(target.id)) {
      const { status, rating } = row.status;
      const positive =
        rating === 1 ||
        (rating === 0 && (status === 'interested' || status === 'applied'));
      const negative = rating === -1 || (rating === 0 && status === 'skipped');
      if ((!positive && !negative) || seen.has(row.job.id)) continue;
      seen.add(row.job.id);
      samples.push({
        breakdown: scoreJob(row.job, target, skills, now, DET_WEIGHTS)
          .breakdown,
        positive,
      });
    }
  }
  return samples;
}

/**
 * New weights from the samples (scored with the base weights). Each part's
 * weight is scaled by 1 + 1.5 x its separation, kept between half and double,
 * then all are scaled back to 100. Null when there are too few of either kind.
 */
export function learnWeights(samples: Sample[]): Learned | null {
  const pos = samples.filter((s) => s.positive);
  const neg = samples.filter((s) => !s.positive);
  if (pos.length < MIN_EACH || neg.length < MIN_EACH) return null;
  const mean = (list: Sample[], part: keyof ScoreBreakdown) =>
    list.reduce((sum, s) => sum + s.breakdown[part] / DET_WEIGHTS[part], 0) /
    list.length;

  const separation = {} as Weights;
  const raw = {} as Weights;
  for (const part of PARTS) {
    separation[part] =
      Math.round((mean(pos, part) - mean(neg, part)) * 100) / 100;
    raw[part] =
      DET_WEIGHTS[part] *
      Math.min(2, Math.max(0.5, 1 + 1.5 * separation[part]));
  }
  const total = PARTS.reduce((sum, part) => sum + raw[part], 0);
  const weights = {} as Weights;
  for (const part of PARTS)
    weights[part] = Math.round((raw[part] / total) * 1000) / 10;
  return { weights, positives: pos.length, negatives: neg.length, separation };
}
