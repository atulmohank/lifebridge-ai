import { describe, expect, it } from 'vitest';
import { REMOVED_NUMBER, scrubPhoneNumbers } from '../../shared/phoneScrub';

describe('scrubPhoneNumbers', () => {
  it('keeps verified directory numbers', () => {
    expect(scrubPhoneNumbers('Call 112 right now.')).toBe('Call 112 right now.');
    expect(scrubPhoneNumbers('Dial 1930 to report the fraud')).toBe(
      'Dial 1930 to report the fraud',
    );
  });

  it('removes unverified short numbers next to calling words', () => {
    expect(scrubPhoneNumbers('Dial 108 for an ambulance')).toBe(
      `Dial ${REMOVED_NUMBER} for an ambulance`,
    );
    expect(scrubPhoneNumbers('हेल्पलाइन 1091 पर कॉल करें')).toContain(REMOVED_NUMBER);
  });

  it('always removes long phone-like numbers', () => {
    expect(scrubPhoneNumbers('His son: 98765 43210.')).toBe(`His son: ${REMOVED_NUMBER}.`);
    expect(scrubPhoneNumbers('Toll free 1800-123-4567')).toBe(`Toll free ${REMOVED_NUMBER}`);
    expect(scrubPhoneNumbers('+91 98765-43210')).toBe(REMOVED_NUMBER);
  });

  it('leaves ordinary quantities alone', () => {
    const text = 'About 200 metres away, 3 people, Sector 14, year 2026.';
    expect(scrubPhoneNumbers(text)).toBe(text);
  });
});

describe('scrubPhoneNumbers edge cases', () => {
  it('keeps a verified number followed by bracketed text intact', () => {
    expect(scrubPhoneNumbers('Call 112 (24x7) now')).toBe('Call 112 (24x7) now');
    expect(scrubPhoneNumbers('Dial 1930 (cyber fraud)')).toBe('Dial 1930 (cyber fraud)');
  });

  it('still removes an unverified number that follows a verified one', () => {
    expect(scrubPhoneNumbers('Call 112 or 98765 43210')).toBe(`Call 112 or ${REMOVED_NUMBER}`);
  });

  it('handles Devanagari digits', () => {
    expect(scrubPhoneNumbers('१०८ पर कॉल करें')).toBe(`${REMOVED_NUMBER} पर कॉल करें`);
    expect(scrubPhoneNumbers('११२ पर कॉल करें')).toBe('११२ पर कॉल करें');
    expect(scrubPhoneNumbers('नंबर ९८७६५ ४३२१०')).toBe(`नंबर ${REMOVED_NUMBER}`);
  });

  it('always removes unverified service codes, but not quantities', () => {
    expect(scrubPhoneNumbers('Get an ambulance via 108.')).toBe(
      `Get an ambulance via ${REMOVED_NUMBER}.`,
    );
    expect(scrubPhoneNumbers('Try 100 or 101 too')).toBe(
      `Try ${REMOVED_NUMBER} or ${REMOVED_NUMBER} too`,
    );
    expect(scrubPhoneNumbers('About 100 metres away, 102 people')).toBe(
      'About 100 metres away, 102 people',
    );
    expect(scrubPhoneNumbers('लगभग 100 लोग')).toBe('लगभग 100 लोग');
  });

  it('does not treat dates as phone numbers', () => {
    expect(scrubPhoneNumbers('Seen on 13-12-2026 at the depot')).toBe(
      'Seen on 13-12-2026 at the depot',
    );
    expect(scrubPhoneNumbers('Date 2026.12.13')).toBe('Date 2026.12.13');
  });
});

describe('scrubPhoneNumbers: every candidate judged in its original context', () => {
  const R = REMOVED_NUMBER;
  it.each([
    ['Call 112 - 1091', `Call 112 - ${R}`],
    ['Call 112-1091', `Call 112-${R}`],
    ['Call 112 / 1091', `Call 112 / ${R}`],
    ['Call 112 – 1091', `Call 112 – ${R}`],
    ['Call 112 — 1091', `Call 112 — ${R}`],
    ['कॉल ११२ - १०९१', `कॉल ११२ - ${R}`],
    ['Call 112 (24x7)', 'Call 112 (24x7)'],
    ['A 100-year-old needs help', 'A 100-year-old needs help'],
    ['A 102 year old man, call 108', `A 102 year old man, call ${R}`],
    ['Call 102, a 5-year-old is hurt', `Call ${R}, a 5-year-old is hurt`],
    ['100 metres; 102 people', '100 metres; 102 people'],
    ['१०० मीटर; १०२ लोग', '१०० मीटर; १०२ लोग'],
    ['Seen 13-12-2026 near gate 4', 'Seen 13-12-2026 near gate 4'],
    ['Call +91 98765 43210 years', `Call ${R} years`],
    ['Toll free 1800-123-4567 or 112', `Toll free ${R} or 112`],
  ])('%s', (input, expected) => {
    expect(scrubPhoneNumbers(input)).toBe(expected);
  });
});
