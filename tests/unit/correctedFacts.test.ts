import { describe, expect, it } from 'vitest';
import { applyCorrections } from '../../server/handler';
import { effectiveFields } from '../../src/lib/fields';
import { DEFAULT_SHARE_OPTIONS, buildCallScript, buildReport } from '../../src/lib/report';
import type { ReportInput } from '../../src/lib/share';
import type { Analysis, Corrections } from '../../shared/schema';
import { makeAnalysis } from '../fixtures';

const model = makeAnalysis();

function input(analysis: Analysis, edits: Corrections, outdated: boolean): ReportInput {
  return {
    analysis,
    fields: effectiveFields(analysis, edits),
    helpingOther: true,
    outdated,
    actionsTaken: [{ text: model.steps[0]?.text ?? '', at: '14:05' }],
  };
}

const OLD_COUNT = /\bthree\b|तीन/i;

function outgoing(reportInput: ReportInput): { scripts: string; report: string } {
  return {
    scripts: [buildCallScript(reportInput, 'en'), buildCallScript(reportInput, 'hi')].join('\n'),
    report: buildReport(reportInput, DEFAULT_SHARE_OPTIONS),
  };
}

describe('people count corrected from 3 to 5', () => {
  const edits = { peopleCount: '5' };
  const cases = {
    'pending edit': input(model, edits, true),
    'failed refresh': input(model, edits, true),
    'model ignored the correction': input(applyCorrections(model, edits), {}, false),
  };

  for (const [when, reportInput] of Object.entries(cases)) {
    it(`states only the corrected count (${when})`, () => {
      const { scripts, report } = outgoing(reportInput);
      expect(scripts).not.toMatch(OLD_COUNT);
      expect(scripts).toContain('Number of people affected: 5.');
      expect(scripts).toContain('प्रभावित लोगों की संख्या: 5।');
      expect(scripts).toContain('Building fire with heavy smoke. Number of people affected: 5.');
      expect(scripts).toContain('Building fire with heavy smoke। प्रभावित लोगों की संख्या: 5।');
      expect(report).toContain('Number of people: 5');
      expect(report).not.toContain('three people trapped');
      expect(report).toContain('Summary: left out because it was written before your corrections');
    });

    it(`keeps the action plan and the separate history of actions taken (${when})`, () => {
      const { report } = outgoing(reportInput);
      expect(report).toContain('Suggested first steps (may not reflect your corrections');
      expect(report).toContain('1. Call 112 now');
      expect(report).toContain('Actions already taken / अब तक उठाए गए कदम:');
      expect(report).toContain('- 14:05 Call 112 now');
    });
  }
});

describe('incident corrected', () => {
  it('describes the corrected incident, not the model’s sentence', () => {
    const edits = { incident: 'Gas cylinder leak, no fire seen' };
    for (const reportInput of [
      input(model, edits, true),
      input(applyCorrections(model, edits), {}, false),
    ]) {
      const { scripts, report } = outgoing(reportInput);
      expect(scripts).toContain('Gas cylinder leak, no fire seen');
      expect(scripts).not.toContain('fire in a building');
      expect(scripts).not.toContain('इमारत में आग');
      expect(report).not.toContain('Fire reported in a building');
    }
  });
});

describe('nothing corrected', () => {
  it('uses the model’s own wording as before', () => {
    const { scripts, report } = outgoing(input(model, {}, false));
    expect(scripts).toContain('three people trapped');
    expect(report).toContain('Summary: Fire reported in a building');
    expect(report).toContain('Suggested first steps:');
  });
});
