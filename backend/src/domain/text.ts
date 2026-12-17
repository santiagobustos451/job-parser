export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Whole-term match, case- and accent-insensitive. Unlike `\b`, works for
 * terms ending in non-ASCII letters or symbols ("c++", "administración").
 */
export function containsTerm(text: string, term: string): boolean {
  const normalizedTerm = normalizeText(term).trim();
  if (!normalizedTerm) {
    return false;
  }
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])${escapeRegExp(normalizedTerm)}(?![\\p{L}\\p{N}])`,
    'u',
  );
  return pattern.test(normalizeText(text));
}

/**
 * A matcher for a search box: every word typed must start a word of the text,
 * in any order, case- and accent-insensitive. Null when nothing was typed.
 */
export function searchMatcher(
  query: string,
): ((text: string) => boolean) | null {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  const patterns = words.map(
    (word) => new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(word)}`, 'u'),
  );
  return (text) => {
    const normalized = normalizeText(text);
    return patterns.every((pattern) => pattern.test(normalized));
  };
}

export function uniqueStrings(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const trimmed = value.trim().replace(/\s+/g, ' ');
    const key = normalizeText(trimmed);
    if (trimmed && !seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

export function slugify(value: string): string {
  return (
    normalizeText(value)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'target'
  );
}
