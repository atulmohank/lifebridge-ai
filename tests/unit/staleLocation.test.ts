import { describe, expect, it } from 'vitest';
import { applyCorrections } from '../../server/handler';
import { effectiveFields } from '../../src/lib/fields';
import { DEFAULT_SHARE_OPTIONS, buildCallScript, buildReport } from '../../src/lib/report';
import type { Analysis, Corrections } from '../../shared/schema';
import { staleLocation } from '../../shared/text';
import { makeAnalysis } from '../fixtures';

describe('staleLocation compares whole tokens', () => {
  it.each([
    ['Sector 1', 'Sector 14'],
    ['Sector 14', 'Sector 1'],
    ['Sector 4', 'Sector 41'],
    ['Sector 41', 'Sector 4'],
    ['सेक्टर १', 'सेक्टर १४'],
    ['नीम चौक', 'नीम चौकी'],
  ])('%s → %s is a change', (old, current) => {
    expect(staleLocation(old, current)).toBe(old);
  });

  it.each([
    ['Sector 14', 'Sector 14 market gate'],
    ['Sector 14', '  sector   14  '],
    ['Sector १४', 'Sector 14'],
    ['नीम चौक', 'गली नंबर 3, नीम चौक'],
  ])('%s → %s is still current', (old, current) => {
    expect(staleLocation(old, current)).toBeNull();
  });

  it('a cleared location makes the old one stale; no old location is never stale', () => {
    expect(staleLocation('Sector 1', null)).toBe('Sector 1');
    expect(staleLocation('Sector 1', '  ')).toBe('Sector 1');
    expect(staleLocation(null, 'Sector 1')).toBeNull();
  });
});

/** "Sector 1" as a whole word, not the start of "Sector 14". */
const OLD_PLACE = /Sector 1(?!\p{N})/u;

const model: Analysis = makeAnalysis({
  fields: { ...makeAnalysis().fields, location: { value: 'Sector 1', source: 'text' } },
  generalArea: 'Sector 1',
  steps: [{ text: 'Call 112 and report the fire at Sector 1.', source: 'text' }],
  callScript: { en: 'There is a fire at Sector 1.', hi: 'Sector 1 पर आग लगी है।' },
  report: { en: 'Fire reported at Sector 1.', hi: 'Sector 1 पर आग की सूचना।' },
});

function input(analysis: Analysis, edits: Corrections, outdated: boolean) {
  return { analysis, fields: effectiveFields(analysis, edits), helpingOther: true, outdated };
}

const withheld = { ...DEFAULT_SHARE_OPTIONS, excludeLocation: true };
const edits = { location: 'Sector 14' };

describe('Sector 1 → Sector 14 in everything that goes out', () => {
  const cases = {
    'before re-analysis': input(model, edits, true),
    'after a failed re-analysis': input(model, edits, true),
    'when the model repeats the old location': input(applyCorrections(model, edits), {}, false),
  };

  for (const [when, reportInput] of Object.entries(cases)) {
    it(`never presents Sector 1 as current ${when}`, () => {
      for (const options of [DEFAULT_SHARE_OPTIONS, withheld]) {
        const outgoing = [
          buildReport(reportInput, options),
          buildCallScript(reportInput, 'en', options),
          buildCallScript(reportInput, 'hi', options),
        ].join('\n');
        expect(outgoing).not.toMatch(OLD_PLACE);
      }
      expect(buildReport(reportInput, DEFAULT_SHARE_OPTIONS)).toContain('Location: Sector 14');
    });
  }

  it('the server drops the stale coarse area', () => {
    expect(applyCorrections(model, edits).generalArea).toBeNull();
  });
});
