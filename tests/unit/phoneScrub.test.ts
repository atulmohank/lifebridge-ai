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
