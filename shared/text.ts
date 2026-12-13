/** Text helpers shared by the server (corrections) and the browser (report privacy). */

/** Placeholder for a location the person removed, in each report language. */
export const UNKNOWN_PLACE = { en: '[location not known]', hi: '[जगह पता नहीं]' } as const;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Letters, marks (Devanagari vowel signs) and digits: a term must not touch these. */
const WORD_CHAR = '[\\p{L}\\p{M}\\p{N}]';

/**
 * Replaces each given term, case-insensitively and only as a whole word ("Ram" does not touch
 * "Ramp"), with the replacement. Longer terms first, so "Ramesh" wins over "Ram".
 */
export function replaceTerms(text: string, terms: readonly string[], replacement: string): string {
  return terms
    .map((term) => term.trim())
    .filter((term) => term.length >= 2)
    .sort((a, b) => b.length - a.length)
    .reduce((acc, term) => {
      const pattern = new RegExp(`(?<!${WORD_CHAR})${escapeRegExp(term)}(?!${WORD_CHAR})`, 'giu');
      return acc.replace(pattern, () => replacement);
    }, text);
}

/** Trimmed, lower-cased and with runs of spaces collapsed: for comparing short texts. */
export function normaliseText(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * The model's location when the person has since changed or cleared it, so any prose that
 * repeats it is out of date. Null when nothing is stale (a refinement such as
 * "Sector 14" → "Sector 14 market gate" keeps the old text accurate).
 */
export function staleLocation(modelValue: string | null, current: string | null): string | null {
  const old = normaliseText(modelValue ?? '');
  if (old === '' || normaliseText(current ?? '').includes(old)) return null;
  return modelValue;
}
