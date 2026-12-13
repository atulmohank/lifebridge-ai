import { describe, expect, it } from 'vitest';
import { applyCorrections } from '../../server/handler';
import { effectiveFields } from '../../src/lib/fields';
import { DEFAULT_SHARE_OPTIONS, buildCallScript, buildReport } from '../../src/lib/report';
import type { Analysis, Corrections } from '../../shared/schema';
import { makeAnalysis } from '../fixtures';

/** A model answer whose prose repeats its own (now outdated) location. */
const OLD = 'Sector 14 market, building behind it';
const stale: Analysis = makeAnalysis({
  steps: [{ text: `Call 112 and report the fire at ${OLD}.`, source: 'text' }],
  callScript: { en: `There is a fire at ${OLD}.`, hi: `${OLD} पर आग लगी है।` },
  report: { en: `Fire reported at ${OLD}.`, hi: `${OLD} पर आग की सूचना।` },
});

/** Report input before re-analysis (or after a failed one): edits on top of the old answer. */
function edited(edits: Corrections) {
  return {
    analysis: stale,
    fields: effectiveFields(stale, edits),
    helpingOther: true,
    outdated: true,
  };
}

const withheld = { ...DEFAULT_SHARE_OPTIONS, excludeLocation: true };

describe('corrected location in the shared report', () => {
  it('Sector 14 → Sector 41 shows only the new location', () => {
    const report = buildReport(edited({ location: 'Sector 41 bus depot' }), DEFAULT_SHARE_OPTIONS);
    expect(report).not.toContain('Sector 14');
    expect(report).toContain('Location: Sector 41 bus depot');
    expect(report).toContain('जगह: Sector 41 bus depot');
  });

  it('Sector 14 → Sector 41 with the location excluded withholds both', () => {
    const report = buildReport(edited({ location: 'Sector 41 bus depot' }), withheld);
    expect(report).not.toContain('Sector 14');
    expect(report).not.toContain('Sector 41');
    expect(report).toContain('Location: [location withheld]');
    expect(report).toContain('जगह: [जगह छिपाई गई]');
  });

  it('a cleared location does not bring back the old one or its area', () => {
    for (const options of [DEFAULT_SHARE_OPTIONS, withheld]) {
      const report = buildReport(edited({ location: '' }), options);
      expect(report).not.toContain('Sector 14');
      expect(report).toContain('Location: not known yet');
      expect(report).toContain('जगह: अभी पता नहीं');
    }
  });

  it('keeps the coarse area while the location is still the model’s own', () => {
    const report = buildReport(edited({}), withheld);
    expect(report).toContain('Location: Sector 14');
    expect(report).not.toContain(OLD);
  });

  it('call scripts in both languages use only the current location', () => {
    const input = edited({ location: 'Sector 41 bus depot' });
    for (const lang of ['en', 'hi'] as const) {
      const script = buildCallScript(input, lang);
      expect(script).not.toContain('Sector 14');
      expect(script).toContain('Sector 41 bus depot');
    }
  });
});

describe('server: a model answer that ignores the corrected location', () => {
  it('drops the old location from every prose field and the stale coarse area', () => {
    const result = applyCorrections(stale, { location: 'Sector 41 bus depot' });
    const text = JSON.stringify(result);
    expect(text).not.toContain('Sector 14');
    expect(result.generalArea).toBeNull();
    expect(result.report.en).toBe('Fire reported at Sector 41 bus depot.');
    expect(result.callScript.hi).toBe('Sector 41 bus depot पर आग लगी है।');

    const report = buildReport(
      { analysis: result, fields: result.fields, helpingOther: true, outdated: false },
      withheld,
    );
    expect(report).not.toContain('Sector 14');
    expect(report).not.toContain('Sector 41');
  });

  it('a cleared location leaves no trace of the old one', () => {
    const result = applyCorrections(stale, { location: '' });
    expect(JSON.stringify(result)).not.toContain('Sector 14');
    expect(result.fields.location).toEqual({ value: null, source: 'user' });
  });
});

describe('prose that names the old place only in part', () => {
  const partial = makeAnalysis({
    fields: { ...makeAnalysis().fields, location: { value: 'गली नंबर 3, नीम चौक', source: 'text' } },
    generalArea: 'नीम चौक',
    callScript: {
      en: 'An elderly woman fell at home in Neem Chowk.',
      hi: 'नीम चौक में एक बुज़ुर्ग महिला गिर गईं।',
    },
    report: { en: 'A neighbour fell at Neem Chowk.', hi: 'नीम चौक में पड़ोसी गिर गईं।' },
  });
  const input = {
    analysis: partial,
    fields: effectiveFields(partial, { location: 'Sector 9 park gate' }),
    helpingOther: true,
    outdated: true,
  };

  it('withholds the summary and the model’s call-script sentence until the plan is updated', () => {
    const report = buildReport(input, DEFAULT_SHARE_OPTIONS);
    expect(report).not.toMatch(/Neem Chowk|नीम चौक/);
    expect(report).toContain('Summary: made before your location correction');
    for (const lang of ['en', 'hi'] as const) {
      const script = buildCallScript(input, lang);
      expect(script).not.toMatch(/Neem Chowk|नीम चौक/);
      expect(script).toContain('Sector 9 park gate');
      expect(script).toContain('Building fire with heavy smoke');
    }
  });
});
