import type { Job } from '../../jobs/types.ts';
import type { Target } from '../../types/target.ts';
import { remoteEligibility } from '../filters/eligibility.ts';
import { locationMatch } from '../filters/location.ts';
import { containsTerm } from '../text.ts';
import { DET_WEIGHTS, RANK_SHARES } from './weights.ts';

export type ScoreBreakdown = {
  title: number;
  keywords: number;
  skills: number;
  recency: number;
  location: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * How well the title fits the target's job titles, 0-1. A title that contains
 * one of them as a phrase starts at 0.6 and reaches 1 when it contains two or
 * more ("Full Stack Developer" for "full stack" + "developer"). A title that
 * contains none gets half of its best word overlap with a term.
 */
function titleRatio(title: string, searchTerms: string[]): number {
  let matched = 0;
  let partial = 0;
  for (const term of searchTerms) {
    if (containsTerm(title, term)) {
      matched++;
      continue;
    }
    const words = term.split(/\s+/).filter((word) => word.length >= 2);
    if (words.length === 0) {
      continue;
    }
    const hits = words.filter((word) => containsTerm(title, word)).length;
    partial = Math.max(partial, hits / words.length);
  }
  if (matched === 0) {
    return partial * 0.5;
  }
  return matched >= 2 ? 1 : 0.6 + 0.4 * partial;
}

function recencyRatio(datePosted: string | null, now: number): number {
  if (!datePosted) {
    return 0.3;
  }
  const posted = Date.parse(datePosted);
  if (Number.isNaN(posted)) {
    return 0.3;
  }
  const ageDays = Math.max(0, (now - posted) / DAY_MS);
  if (ageDays <= 3) {
    return 1;
  }
  return Math.max(0, 1 - (ageDays - 3) / 27);
}

/** Cheap, explainable 0-100 relevance score. No network, no LLM. */
export function scoreJob(
  job: Job,
  target: Target,
  cvSkills: string[],
  now: number = Date.now(),
  weights: Record<keyof ScoreBreakdown, number> = DET_WEIGHTS,
): { score: number; breakdown: ScoreBreakdown } {
  const text = `${job.title}\n${job.description}`;

  const keywordHits = target.preferredKeywords.filter((k) =>
    containsTerm(text, k),
  ).length;
  const keywordRatio =
    target.preferredKeywords.length === 0
      ? 0
      : Math.min(1, keywordHits / Math.min(target.preferredKeywords.length, 4));

  const skillHits = cvSkills.filter(
    (s) => s.trim().length >= 2 && containsTerm(text, s),
  ).length;

  const match = locationMatch(job, target);
  // A remote job that does not say who can apply, or may require moving, counts half for location.
  const unclear = remoteEligibility(job, target.remoteRegions) !== 'eligible';

  const breakdown: ScoreBreakdown = {
    title: round1(titleRatio(job.title, target.searchTerms) * weights.title),
    keywords: round1(keywordRatio * weights.keywords),
    skills: round1(Math.min(1, skillHits / 5) * weights.skills),
    recency: round1(recencyRatio(job.datePosted, now) * weights.recency),
    location: round1(
      (match === 'explicit' ? 1 : match === 'generic' ? 0.5 : 0) *
        (unclear ? 0.5 : 1) *
        weights.location,
    ),
  };

  const score = round1(
    breakdown.title +
      breakdown.keywords +
      breakdown.skills +
      breakdown.recency +
      breakdown.location,
  );
  return { score, breakdown };
}

export function computeRank(detScore: number, llmScore: number | null): number {
  const rank =
    llmScore === null
      ? detScore
      : RANK_SHARES.det * detScore + RANK_SHARES.llm * llmScore;
  return round1(rank);
}
