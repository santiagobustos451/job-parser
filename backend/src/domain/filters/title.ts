import type { Job } from '../../jobs/types.ts';
import { containsTerm } from '../text.ts';

/**
 * True when the title contains at least one of the terms as a whole phrase
 * ("full stack" matches "Desarrollador Full Stack Sr", not "Stack of Full Boxes").
 * Case and accents are ignored. No terms = any title.
 */
export function titleMatches(title: string, terms: string[]): boolean {
  return terms.length === 0 || terms.some((term) => containsTerm(title, term));
}

export function titleExcluded(
  title: string,
  excludedTitleKeywords: string[],
): boolean {
  return excludedTitleKeywords.some((keyword) => containsTerm(title, keyword));
}

/** A target wants a title that matches one of its job titles and none of its exclusions. */
export function wantsTitle(
  title: string,
  target: { searchTerms: string[]; excludedTitleKeywords: string[] },
): boolean {
  return (
    titleMatches(title, target.searchTerms) &&
    !titleExcluded(title, target.excludedTitleKeywords)
  );
}

/** Title rules apply to the title only, never to the description. */
export function passesTitleFilter(
  job: Job,
  target: { searchTerms: string[]; excludedTitleKeywords: string[] },
): boolean {
  return wantsTitle(job.title, target);
}
