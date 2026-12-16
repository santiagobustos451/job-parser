// Choosing the option of a list that means a given value.
import { containsTerm, normalizeText } from '../text.ts';

export const YES = new Set(['yes', 'si', 'y', 'true']);

/** The one option that means `value`, or null when none or several do. */
export function pickOption(options: string[], value: string): string | null {
  const wanted = normalizeText(value).trim();
  if (!wanted) return null;
  const clean = (text: string) =>
    normalizeText(text)
      .replace(/[^\p{L}\p{N}+ ]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const exact = options.filter((o) => clean(o) === clean(value));
  if (exact.length === 1) return exact[0]!;
  if (YES.has(wanted)) {
    const yes = options.filter((o) => YES.has(clean(o)));
    return yes.length === 1 ? yes[0]! : null;
  }
  const containing = options.filter((o) => containsTerm(o, value));
  return containing.length === 1 ? containing[0]! : null;
}
