import type { Job } from '../../jobs/types.ts';
import { containsTerm } from '../text.ts';

/** Exclusions apply to the title only, never to the description. */
export function passesTitleFilter(
  job: Job,
  excludedTitleKeywords: string[],
): boolean {
  return !excludedTitleKeywords.some((keyword) =>
    containsTerm(job.title, keyword),
  );
}
