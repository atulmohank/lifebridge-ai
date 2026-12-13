import { describe, expect, it } from 'vitest';
import { applyCorrections } from '../../server/handler';
import { buildUserPrompt } from '../../server/prompt';
import {
  initialSession,
  isSessionOutdated,
  sessionReducer,
  toRequest,
  type Action,
  type Session,
} from '../../src/lib/session';
import { AnalyzeRequestSchema, type Contradiction } from '../../shared/schema';
import { makeAnalysis } from '../fixtures';

const conflict = (summary: string, values: [string, string]): Contradiction => ({
  field: 'other',
  summary,
  options: [
    { value: values[0], source: 'text' },
    { value: values[1], source: 'image' },
  ],
});

const time = conflict('When did it start?', ['Now', 'Yesterday']);
const water = conflict('Is the water still rising?', ['Now', 'It stopped']);
const analysis = makeAnalysis({ contradictions: [time, water] });

const run = (actions: Action[], start: Session = initialSession()): Session =>
  actions.reduce(sessionReducer, start);

/** A session showing `analysis` after a first successful request. */
const shown = run([
  { type: 'setText', text: 'flood' },
  { type: 'submit' },
  { type: 'received', requestId: 1, analysis },
]);

const pick = (index: number, value: string): Action => ({
  type: 'resolveConflict',
  index,
  key: 'other',
  value,
});

describe('"Other" contradiction resolutions', () => {
  it('sends the chosen value with the conflict it settles, and marks the plan outdated', () => {
    const s = run([pick(0, 'Yesterday')], shown);
    expect(toRequest(s).resolutions).toEqual([
      { conflict: 'When did it start?', choice: 'Yesterday' },
    ]);
    expect(isSessionOutdated(s)).toBe(true);
    expect(s.resolved).toEqual([0]);
  });

  it('replaces an earlier choice for the same conflict', () => {
    const s = run([pick(0, 'Yesterday'), pick(0, 'Now')], shown);
    expect(toRequest(s).resolutions).toEqual([{ conflict: 'When did it start?', choice: 'Now' }]);
  });

  it('keeps conflicts with similar option wording independent, even when reordered', () => {
    const s = run([pick(0, 'Now'), { type: 'reanalyze' }], shown);
    const reordered = makeAnalysis({ contradictions: [water, time] });
    const next = sessionReducer(s, {
      type: 'received',
      requestId: s.requestId,
      analysis: reordered,
    });
    expect(next.resolved).toEqual([1]);
    expect(isSessionOutdated(next)).toBe(false);
  });

  it('keeps the choice and the outdated mark when re-analysis fails', () => {
    const s = run([pick(0, 'Yesterday'), { type: 'reanalyze' }], shown);
    const failed = sessionReducer(s, {
      type: 'failed',
      requestId: s.requestId,
      error: { code: 'timeout', retryable: true, message: 'slow' },
    });
    expect(failed.analysis.status).toBe('partial');
    expect(toRequest(failed).resolutions).toEqual([
      { conflict: 'When did it start?', choice: 'Yesterday' },
    ]);
    expect(isSessionOutdated(failed)).toBe(true);
  });

  it('reaches the prompt as fenced data, and the server drops only the settled conflict', () => {
    const request = AnalyzeRequestSchema.parse(toRequest(run([pick(0, 'Yesterday')], shown)));
    const prompt = buildUserPrompt(request);
    expect(prompt).toMatch(/settled[\s\S]*<<<\n- When did it start\? → Yesterday\n>>>/);

    const result = applyCorrections(analysis, {}, 'en', request.resolutions);
    expect(result.contradictions).toEqual([water]);
  });
});
