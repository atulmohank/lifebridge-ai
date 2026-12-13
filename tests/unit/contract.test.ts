import { describe, expect, it } from 'vitest';
import { route, type RouteRequest } from '../../api/analyze';
import { RATE_LIMIT } from '../../server/guards';
import { SYSTEM_INSTRUCTION } from '../../server/prompt';
import { FIELD_MAX_CHARS, LIMITS, fieldTooLong } from '../../shared/limits';
import { AUDIO_TYPES } from '../../shared/limits';
import { AnalysisSchema, AnalyzeRequestSchema, FIELD_KEYS } from '../../shared/schema';
import { AUDIO_ACCEPT } from '../../src/lib/validation';
import { initialSession, sessionReducer as reduce, toRequest } from '../../src/lib/session';
import { makeAnalysis } from '../fixtures';

const text = (length: number): string => 'a'.repeat(length);

describe('one limit per field, shared by the editor, the options and the API', () => {
  it('has the documented limits', () => {
    expect(FIELD_MAX_CHARS).toEqual({
      location: 200,
      affected: 200,
      incident: 400,
      peopleCount: 40,
    });
  });

  for (const key of FIELD_KEYS) {
    const max = FIELD_MAX_CHARS[key];
    it(`${key}: ${max} characters pass, ${max + 1} are rejected and flagged`, () => {
      const request = (value: string) =>
        AnalyzeRequestSchema.safeParse({ text: 'Fire', corrections: { [key]: value } });
      expect(request(text(max)).success).toBe(true);
      expect(request(text(max + 1)).success).toBe(false);
      expect(fieldTooLong(key, text(max))).toBe(false);
      expect(fieldTooLong(key, text(max + 1))).toBe(true);
    });
  }

  it('accepts an assessment whose option is longer than its field allows', () => {
    const base = makeAnalysis();
    const long = text(FIELD_MAX_CHARS.location + 1);
    const analysis = {
      ...base,
      contradictions: [
        {
          field: 'location',
          summary: 'Two places were mentioned',
          options: [
            { value: long, source: 'text' },
            { value: 'Sector 9', source: 'audio' },
          ],
        },
      ],
    };
    expect(AnalysisSchema.safeParse(analysis).success).toBe(true);
  });
});

describe('an over-long option is flagged for editing, never truncated or sent', () => {
  const long = text(FIELD_MAX_CHARS.location + 1);
  const withAnalysis = reduce(
    reduce(reduce(initialSession('en'), { type: 'setText', text: 'Fire' }), { type: 'submit' }),
    {
      type: 'received',
      requestId: 1,
      analysis: makeAnalysis(),
    },
  );

  it('keeps the whole value and does not start a re-analysis', () => {
    const chosen = reduce(withAnalysis, {
      type: 'resolveConflict',
      index: 0,
      key: 'location',
      value: long,
    });
    expect(chosen.edits.location).toBe(long);
    expect(fieldTooLong('location', chosen.edits.location ?? '')).toBe(true);
    expect(reduce(chosen, { type: 'reanalyze' })).toBe(chosen);
  });

  it('re-analyses once the person shortens it', () => {
    const fixed = reduce(withAnalysis, { type: 'editField', key: 'location', value: 'Sector 9' });
    const next = reduce(fixed, { type: 'reanalyze' });
    expect(next.analysis.status).toBe('loading');
    expect(toRequest(next).corrections).toEqual({ location: 'Sector 9' });
  });
});

describe('steps: a writing target and a higher acceptance limit', () => {
  const withSteps = (count: number) =>
    AnalysisSchema.safeParse(
      makeAnalysis({
        steps: Array.from({ length: count }, (_, i) => ({ text: `Step ${i + 1}`, source: null })),
      }),
    ).success;

  it('asks the model for at most 6 steps', () => {
    expect(LIMITS.stepsTarget).toBe(6);
    expect(SYSTEM_INSTRUCTION).toContain('Up to 6 steps');
  });

  it('accepts up to 8 steps and rejects 9', () => {
    expect(LIMITS.stepsMax).toBe(8);
    expect(withSteps(7)).toBe(true);
    expect(withSteps(8)).toBe(true);
    expect(withSteps(9)).toBe(false);
  });
});

describe('small contract details', () => {
  it('derives Retry-After from the rate-limit window', async () => {
    const headers = new Map<string, string>();
    const res = {
      setHeader: (name: string, value: string) => headers.set(name, value),
      status: () => ({ json: () => undefined }),
    };
    const req: RouteRequest = {
      method: 'POST',
      headers: { host: 'a.test', origin: 'https://a.test', 'x-forwarded-for': '203.0.113.9' },
      body: {},
    };
    for (let i = 0; i <= RATE_LIMIT.requests; i += 1) await route(req, res);
    expect(headers.get('Retry-After')).toBe(String(RATE_LIMIT.windowMs / 1000));
  });

  it('accepts every allowed audio type plus extension fallbacks', () => {
    const accepted = AUDIO_ACCEPT.split(',');
    for (const type of AUDIO_TYPES) expect(accepted).toContain(type);
    for (const ext of ['.webm', '.mp3', '.m4a']) expect(accepted).toContain(ext);
  });
});
