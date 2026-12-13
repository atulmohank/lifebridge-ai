import { VERIFIED_NUMBERS } from './resources.js';

export const REMOVED_NUMBER = '[number removed]';

/** Digit runs that may contain spaces, dashes, dots or brackets, optionally starting with +. */
const NUMBER_PATTERN = /\+?\d[\d\s\-().]{1,18}\d/g;

/** Words that turn a short number (3–6 digits) into a phone number. */
const CALL_CONTEXT =
  /(call|dial|phone|helpline|hotline|number|contact|ring|sms|whatsapp|कॉल|फोन|फ़ोन|नंबर|हेल्पलाइन|संपर्क)/i;

const CONTEXT_WINDOW = 24;

function digitsOf(text: string): string {
  return text.replace(/\D/g, '');
}

function looksLikePhone(match: string, before: string, after: string): boolean {
  const digits = digitsOf(match);
  if (digits.length >= 7) return true;
  if (digits.length < 3) return false;
  return CALL_CONTEXT.test(before) || CALL_CONTEXT.test(after);
}

/**
 * Removes phone-number-like strings that are not in the verified directory.
 * Long digit runs (7+) are always treated as phone numbers; short ones (3–6) only when a
 * calling word sits nearby, so "3 people" or "200 metres" survive.
 */
export function scrubPhoneNumbers(text: string): string {
  return text.replace(NUMBER_PATTERN, (match: string, offset: number, whole: string) => {
    const before = whole.slice(Math.max(0, offset - CONTEXT_WINDOW), offset);
    const after = whole.slice(offset + match.length, offset + match.length + CONTEXT_WINDOW);
    if (!looksLikePhone(match, before, after)) return match;
    return VERIFIED_NUMBERS.has(digitsOf(match)) ? match : REMOVED_NUMBER;
  });
}
