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

describe('privacy-filtered export', () => {
  const named = makeAnalysis({
    identifyingNames: ['Asha', 'आशा'],
    fields: { ...makeAnalysis().fields, affected: { value: 'Asha, 70', source: 'text' } },
    steps: [{ text: 'Stay with Asha (आशा) until help comes.', source: 'text' }],
    report: { en: 'Asha needs help.', hi: 'आशा को मदद चाहिए।' },
  });
  const names = { ...DEFAULT_SHARE_OPTIONS, excludeNames: true };

  it('removes English and Hindi forms of a name', () => {
    const report = buildReport(input({ analysis: named, fields: named.fields }), names);
    expect(report).not.toContain('Asha');
    expect(report).not.toContain('आशा');
    expect(report).toContain('Who is affected: [name withheld], 70');
  });

  it('does not share translated prose the name list may not cover', () => {
    const latinOnly = { ...named, identifyingNames: ['Asha'] };
    const report = buildReport(input({ analysis: latinOnly, fields: named.fields }), names);
    expect(report).not.toContain('Asha');
    expect(report).not.toContain('आशा को मदद');
    expect(report).toContain('Summary: left out to protect privacy');
    expect(report).toContain('सारांश: निजता के लिए छोड़ा गया');
  });

  it('keeps names and the summary when nothing is excluded', () => {
    const report = buildReport(
      input({ analysis: named, fields: named.fields }),
      DEFAULT_SHARE_OPTIONS,
    );
    expect(report).toContain('Summary: Asha needs help.');
    expect(report).toContain('सारांश: आशा को मदद चाहिए।');
  });

  it('does not damage words that merely contain a short name', () => {
    const ram = makeAnalysis({
      identifyingNames: ['Ram'],
      fields: {
        ...makeAnalysis().fields,
        affected: { value: 'Ram, near the ramp', source: 'text' },
      },
    });
    const report = buildReport(input({ analysis: ram, fields: ram.fields }), names);
    expect(report).toContain('Who is affected: [name withheld], near the ramp');
  });
});

describe('each language block gets its own wording', () => {
  const named = (): ReportInput => {
    const base = input();
    const affected = { value: 'Asha, 70, fell down the stairs', source: 'text' as const };
    return { ...base, fields: { ...base.fields, affected } };
  };
  const split = (report: string): [string, string] => {
    const at = report.indexOf('— LIFEBridge घटना रिपोर्ट —');
    return [report.slice(0, at), report.slice(at)];
  };
  const noNames = { ...DEFAULT_SHARE_OPTIONS, excludeNames: true };

  it('withholds a name with the placeholder of each block’s language', () => {
    const [en, hi] = split(buildReport(named(), noNames));
    expect(en).toContain('Who is affected: [name withheld], 70');
    expect(hi).toContain('कौन प्रभावित है: [नाम छिपाया गया], 70');
    expect(hi).not.toContain('[name withheld]');
    expect(`${en}${hi}`).not.toContain('Asha');
  });

  it('labels each block unverified with the interface wording', () => {
    const [en, hi] = split(buildReport(input(), DEFAULT_SHARE_OPTIONS));
    expect(en).toContain('Unverified — confirm with authorities');
    expect(hi).toContain('अपुष्ट — अधिकारियों से पुष्टि करें');
  });

  it('shows the outdated warning in both blocks', () => {
    const [en, hi] = split(buildReport(input({ outdated: true }), DEFAULT_SHARE_OPTIONS));
    expect(en).toContain('may not match them');
    expect(hi).toContain('मेल नहीं खा सकते');
  });

  it('shares exactly the report text over WhatsApp', () => {
    const report = buildReport(named(), noNames);
    const shared = new URL(whatsappUrl(report)).searchParams.get('text');
    expect(shared).toBe(report);
  });
});
