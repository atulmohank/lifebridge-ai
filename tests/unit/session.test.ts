import { describe, expect, it } from 'vitest';
import { changedFields, effectiveFields, isOutdated } from '../../src/lib/fields';
import {
  currentAnalysis,
  initialSession,
  sessionReducer,
  toRequest,
  type Action,
  type Session,
} from '../../src/lib/session';
import { makeAnalysis } from '../fixtures';

const run = (actions: Action[], start: Session = initialSession()): Session =>
  actions.reduce(sessionReducer, start);

const apiError = { code: 'timeout', retryable: true, message: 'slow' } as const;

describe('sessionReducer', () => {
  it('ignores submit without input', () => {
    expect(run([{ type: 'submit' }]).phase).toBe('describe');
  });

  it('moves to act and loading on submit, then success', () => {
    const loading = run([{ type: 'setText', text: 'help' }, { type: 'submit' }]);
    expect(loading.phase).toBe('act');
    expect(loading.analysis.status).toBe('loading');
    const done = sessionReducer(loading, {
      type: 'received',
      requestId: loading.requestId,
      analysis: makeAnalysis(),
    });
    expect(done.analysis.status).toBe('success');
  });

  it('ignores responses from older requests', () => {
    const loading = run([{ type: 'setText', text: 'help' }, { type: 'submit' }]);
    const stale = sessionReducer(loading, { type: 'failed', requestId: 0, error: apiError });
    expect(stale).toBe(loading);
  });

  it('keeps the old plan as partial when re-analysis fails', () => {
    const analysis = makeAnalysis();
    const s = run([
      { type: 'setText', text: 'help' },
      { type: 'submit' },
      { type: 'received', requestId: 1, analysis },
      { type: 'editField', key: 'location', value: 'Sector 41' },
      { type: 'reanalyze' },
      { type: 'failed', requestId: 2, error: apiError },
    ]);
    expect(s.analysis).toEqual({ status: 'partial', analysis, error: apiError });
    expect(s.edits.location).toBe('Sector 41');
    expect(currentAnalysis(s.analysis)).toBe(analysis);
  });

  it('shows the fallback when the first request fails', () => {
    const s = run([
      { type: 'setText', text: 'help' },
      { type: 'submit' },
      { type: 'failed', requestId: 1, error: apiError },
    ]);
    expect(s.analysis.status).toBe('error');
    expect(currentAnalysis(s.analysis)).toBeNull();
  });

  it('resolves contradictions into edits', () => {
    const s = run([
      { type: 'resolveConflict', index: 0, key: 'location', value: 'Sector 14' },
      { type: 'resolveConflict', index: 0, key: 'location', value: 'Sector 14' },
      { type: 'resolveConflict', index: 1, key: 'other', value: 'x' },
    ]);
    expect(s.edits).toEqual({ location: 'Sector 14' });
    expect(s.resolved).toEqual([0, 1]);
  });

  it('handles draft, language, navigation and reset actions', () => {
    const s = run([
      { type: 'setLanguage', language: 'hi' },
      { type: 'setHelpingOther', helpingOther: true },
      { type: 'setImage', image: null },
      { type: 'setAudio', audio: null },
      { type: 'loadExample', draft: { text: 'x', image: null, audio: null, helpingOther: false } },
      { type: 'goTo', phase: 'handoff' },
    ]);
    expect(s.draft.text).toBe('x');
    expect(s.phase).toBe('handoff');
    const reset = sessionReducer(s, { type: 'reset' });
    expect(reset.language).toBe('hi');
    expect(reset.phase).toBe('describe');
    expect(sessionReducer(initialSession(), { type: 'reanalyze' }).analysis.status).toBe('idle');
  });

  it('logs steps as done with a time, toggles them off, and clears them on a new plan', () => {
    const done = run([
      { type: 'toggleStepDone', index: 0, at: '14:05' },
      { type: 'toggleStepDone', index: 2, at: '14:07' },
      { type: 'toggleStepDone', index: 2, at: '14:09' },
    ]);
    expect(done.stepsDone).toEqual({ 0: '14:05' });
    const fresh = sessionReducer(done, {
      type: 'received',
      requestId: 0,
      analysis: makeAnalysis(),
    });
    expect(fresh.stepsDone).toEqual({});
  });

  it('builds a request with only non-empty corrections', () => {
    const s = run([
      { type: 'setText', text: 'help' },
      { type: 'editField', key: 'location', value: 'Sector 14' },
      { type: 'editField', key: 'affected', value: ' ' },
    ]);
    expect(toRequest(s)).toMatchObject({ text: 'help', corrections: { location: 'Sector 14' } });
    expect(toRequest(initialSession()).corrections).toBeUndefined();
  });
});

describe('fields', () => {
  const analysis = makeAnalysis();

  it('lets edits win and tags them as confirmed by the person', () => {
    const fields = effectiveFields(analysis, { peopleCount: '4', affected: '' });
    expect(fields.peopleCount).toEqual({ value: '4', source: 'user' });
    expect(fields.affected).toEqual({ value: null, source: 'user' });
    expect(fields.location).toBe(analysis.fields.location);
  });

  it('detects outdated assessments against what was applied', () => {
    expect(isOutdated(analysis, {}, {})).toBe(false);
    expect(changedFields(analysis, { location: 'Sector 41' }, {})).toEqual(['location']);
    expect(isOutdated(analysis, { location: 'Sector 41' }, { location: 'Sector 41' })).toBe(false);
    const same = { location: analysis.fields.location.value ?? '' };
    expect(isOutdated(analysis, same, {})).toBe(false);
  });
});
