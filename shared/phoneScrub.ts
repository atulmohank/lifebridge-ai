import { VERIFIED_NUMBERS } from './resources.js';

export const REMOVED_NUMBER = '[number removed]';

const DIGIT = '[0-9०-९]';

/** Digit runs (ASCII or Devanagari) that may contain spaces, dashes, dots or brackets. */
const NUMBER_PATTERN = new RegExp(`\\+?${DIGIT}[0-9०-९\\s\\-().]{1,18}${DIGIT}`, 'g');

/** Words that turn a short number (3–6 digits) into a phone number. */
const CALL_CONTEXT = new RegExp(
  [
    'call|dial|phone|helpline|hotline|number|contact|ring|sms|whatsapp',
    'ambulance|police|fire|emergency',
    'कॉल|फोन|फ़ोन|नंबर|हेल्पलाइन|संपर्क|एम्बुलेंस|एंबुलेंस|पुलिस|आपातकाल',
  ].join('|'),
  'i',
);

/**
 * Well-known Indian service codes that are not in the verified directory (they vary by state
 * or could not be confirmed on an official page). Removed even without a calling word, unless
 * they are clearly a quantity ("100 metres", "102 लोग").
 */
const UNVERIFIED_SERVICE_CODES: ReadonlySet<string> = new Set(['100', '101', '102', '108']);

/** Units and count words that mark a number as a quantity. */
const QUANTITY_WORDS: ReadonlySet<string> = new Set(
  [
    '%,people,person,persons,metre,metres,meter,meters,m,km,kms,kg',
    'year,years,yr,yrs,minute,minutes,min,mins,hour,hours,hr,hrs,rupees,rs',
    'लोग,लोगों,व्यक्ति,मीटर,किलोमीटर,किमी,साल,वर्ष,मिनट,घंटे,रुपये',
  ]
    .join(',')
    .split(','),
);

/** First word after the number, lower-cased, without trailing punctuation. */
function nextWord(after: string): string {
  const word = after.trimStart().split(/\s/)[0] ?? '';
  return word.replace(/[^\p{L}\p{M}%]/gu, '').toLowerCase();
}

/** Dates such as 13-12-2026, 13.12.26 or 2026-12-13 are never phone numbers. */
const DATE_PATTERN = /^(\d{1,2}[-.]\d{1,2}[-.]\d{2,4}|\d{4}[-.]\d{1,2}[-.]\d{1,2})$/;

/** A leading digit block followed by a separator, e.g. "112" in "112 (24x7)". */
const LEADING_BLOCK = /^\+?[0-9०-९]+/;

const CONTEXT_WINDOW = 24;

/** Converts Devanagari digits to ASCII digits. */
function toAsciiDigits(text: string): string {
  return text.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));
}

function digitsOf(text: string): string {
  return toAsciiDigits(text).replace(/\D/g, '');
}

function isQuantity(after: string): boolean {
  return after.startsWith('%') || QUANTITY_WORDS.has(nextWord(after));
}

function looksLikePhone(digits: string, before: string, after: string): boolean {
  if (digits.length >= 7) return true;
  if (digits.length < 3) return false;
  if (UNVERIFIED_SERVICE_CODES.has(digits) && !isQuantity(after)) return true;
  return CALL_CONTEXT.test(before) || CALL_CONTEXT.test(after);
}

function scrubMatch(match: string, before: string, after: string): string {
  if (DATE_PATTERN.test(toAsciiDigits(match))) return match;
  const lead = LEADING_BLOCK.exec(match)?.[0] ?? '';
  const rest = match.slice(lead.length);
  // A verified number followed by something else ("112 (24x7)", "112 or 98765 43210"):
  // keep the number and judge the remainder on its own.
  if (rest !== '' && VERIFIED_NUMBERS.has(digitsOf(lead))) {
    return lead + scrubPhoneNumbers(rest);
  }
  const digits = digitsOf(match);
  if (!looksLikePhone(digits, before, after)) return match;
  return VERIFIED_NUMBERS.has(digits) ? match : REMOVED_NUMBER;
}

/**
 * Removes phone-number-like strings that are not in the verified directory.
 * Long digit runs (7+) are always treated as phone numbers; short ones (3–6) when a calling
 * word sits nearby or when they are a known unverified service code. Dates and ordinary
 * quantities ("3 people", "200 metres") survive. Devanagari digits are handled too.
 */
export function scrubPhoneNumbers(text: string): string {
  return text.replace(NUMBER_PATTERN, (match: string, offset: number, whole: string) => {
    const before = whole.slice(Math.max(0, offset - CONTEXT_WINDOW), offset);
    const after = whole.slice(offset + match.length, offset + match.length + CONTEXT_WINDOW);
    return scrubMatch(match, before, after);
  });
}
