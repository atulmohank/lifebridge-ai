import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SHARE_OPTIONS,
  buildCallScript,
  buildReport,
  whatsappUrl,
  type ReportInput,
} from '../../src/lib/report';
import { replaceTerms } from '../../shared/text';
import { makeAnalysis } from '../fixtures';

function input(overrides: Partial<ReportInput> = {}): ReportInput {
  const analysis = makeAnalysis();
  return { analysis, fields: analysis.fields, helpingOther: true, outdated: false, ...overrides };
}

describe('buildCallScript', () => {
  it('opens with the location and lists unknowns, in English', () => {
    const script = buildCallScript(input(), 'en');
    expect(script).toMatch(
      /^I'm reporting an incident near Sector 14 market, building behind it\./,
    );
    expect(script).toContain('We do not yet know: exact building name.');
    expect(script).toContain('Number of people affected: 3.');
    expect(script).toContain('I am calling to help someone else.');
  });

  it('works in Hindi and without a known location', () => {
    const base = input();
    const fields = { ...base.fields, location: { value: null, source: null } };
    const script = buildCallScript({ ...base, fields, helpingOther: false }, 'hi');
    expect(script).toContain('सटीक जगह अभी पता नहीं है');
    expect(script).toContain('मैं अपने लिए कॉल कर रहा/रही हूँ।');
  });
});

describe('buildReport', () => {
  it('is bilingual, labelled unverified and never claims dispatch', () => {
    const report = buildReport(input(), DEFAULT_SHARE_OPTIONS);
    expect(report).toContain('Unverified');
    expect(report).toContain('घटना रिपोर्ट');
    expect(report).toContain('No emergency service has been contacted by this app');
    expect(report).toContain('1. Call 112 now');
  });

  it('lists actions already taken with their times', () => {
    const report = buildReport(
      input({ actionsTaken: [{ text: 'Called 112', at: '14:05' }] }),
      DEFAULT_SHARE_OPTIONS,
    );
    expect(report).toContain('Actions already taken / अब तक उठाए गए कदम:');
    expect(report).toContain('- 14:05 Called 112');
  });

  it('marks outdated reports', () => {
    expect(buildReport(input({ outdated: true }), DEFAULT_SHARE_OPTIONS)).toContain(
      'may not match them',
    );
  });

  it('excludes names and exact location on request', () => {
    const report = buildReport(input(), {
      excludeNames: true,
      excludeLocation: true,
      callbackPhone: null,
    });
    expect(report).not.toContain('Asha');
    expect(report).not.toContain('Sector 14 market, building behind it');
    expect(report).toContain('Location: Sector 14');
  });

  it('uses a placeholder when no general area is known', () => {
    const base = input();
    const analysis = { ...base.analysis, generalArea: null };
    const report = buildReport(
      { ...base, analysis },
      { ...DEFAULT_SHARE_OPTIONS, excludeLocation: true },
    );
    expect(report).toContain('[location withheld]');
  });

  it('includes the callback number only when given', () => {
    const withPhone = buildReport(input(), {
      ...DEFAULT_SHARE_OPTIONS,
      callbackPhone: '98765 43210',
    });
    expect(withPhone).toContain('Callback number: 98765 43210');
    expect(buildReport(input(), DEFAULT_SHARE_OPTIONS)).not.toContain('Callback number');
  });
});

describe('helpers', () => {
  it('redacts longest terms first, case-insensitively', () => {
    expect(replaceTerms('Ram and RAMESH', ['Ram', 'Ramesh'], '[x]')).toBe('[x] and [x]');
    expect(replaceTerms('a.b', ['a.b', ' '], '[x]')).toBe('[x]');
    expect(replaceTerms('Ram took the ramp', ['Ram'], '[x]')).toBe('[x] took the ramp');
  });

  it('encodes the WhatsApp link', () => {
    expect(whatsappUrl('a b&c')).toBe('https://wa.me/?text=a%20b%26c');
  });
});
