import type {
  Analysis,
  AnalyzeRequest,
  ApiError,
  Corrections,
  FieldKey,
  UiLanguage,
} from '../../shared/schema';

export interface Attachment {
  readonly mimeType: string;
  readonly data: string;
  readonly previewUrl: string;
  readonly sizeBytes: number;
}

export interface Draft {
  readonly text: string;
  readonly image: Attachment | null;
  readonly audio: Attachment | null;
  readonly helpingOther: boolean;
}

/** Request/result lifecycle. `partial` = a re-analysis failed but the earlier plan is kept. */
export type AnalysisState =
  | { readonly status: 'idle' }
  | { readonly status: 'loading'; readonly previous: Analysis | null }
  | { readonly status: 'success'; readonly analysis: Analysis }
  | { readonly status: 'partial'; readonly analysis: Analysis; readonly error: ApiError }
  | { readonly status: 'error'; readonly error: ApiError };

export type Phase = 'describe' | 'act' | 'handoff';

export interface Session {
  readonly phase: Phase;
  readonly language: UiLanguage;
  readonly draft: Draft;
  readonly analysis: AnalysisState;
  /** Field values the person typed or picked. */
  readonly edits: Corrections;
  /** Corrections the current analysis was produced with. */
  readonly applied: Corrections;
  /** Indexes of contradictions the person resolved in the current analysis. */
  readonly resolved: readonly number[];
  /** Steps the person marked done (index → time), kept in memory only. */
  readonly stepsDone: Readonly<Record<number, string>>;
  /** Increments per request so late responses from older requests are ignored. */
  readonly requestId: number;
}

export type Action =
  | { readonly type: 'setLanguage'; readonly language: UiLanguage }
  | { readonly type: 'setText'; readonly text: string }
  | { readonly type: 'setImage'; readonly image: Attachment | null }
  | { readonly type: 'setAudio'; readonly audio: Attachment | null }
  | { readonly type: 'setHelpingOther'; readonly helpingOther: boolean }
  | { readonly type: 'loadExample'; readonly draft: Draft }
  | { readonly type: 'submit' }
  | { readonly type: 'reanalyze' }
  | { readonly type: 'received'; readonly requestId: number; readonly analysis: Analysis }
  | { readonly type: 'failed'; readonly requestId: number; readonly error: ApiError }
  | { readonly type: 'editField'; readonly key: FieldKey; readonly value: string }
  | {
      readonly type: 'resolveConflict';
      readonly index: number;
      readonly key: FieldKey | 'other';
      readonly value: string;
    }
  | { readonly type: 'toggleStepDone'; readonly index: number; readonly at: string }
  | { readonly type: 'goTo'; readonly phase: Phase }
  | { readonly type: 'reset' };

const EMPTY_DRAFT: Draft = { text: '', image: null, audio: null, helpingOther: false };

export function initialSession(language: UiLanguage = 'en'): Session {
  return {
    phase: 'describe',
    language,
    draft: EMPTY_DRAFT,
    analysis: { status: 'idle' },
    edits: {},
    applied: {},
    resolved: [],
    stepsDone: {},
    requestId: 0,
  };
}

export function hasInput(draft: Draft): boolean {
  return draft.text.trim() !== '' || draft.image !== null || draft.audio !== null;
}

/** The analysis currently on screen, whatever the request state. */
export function currentAnalysis(state: AnalysisState): Analysis | null {
  switch (state.status) {
    case 'success':
    case 'partial':
      return state.analysis;
    case 'loading':
      return state.previous;
    case 'idle':
    case 'error':
      return null;
  }
}

function withDraft(session: Session, draft: Partial<Draft>): Session {
  return { ...session, draft: { ...session.draft, ...draft } };
}

function received(session: Session, analysis: Analysis): Session {
  return {
    ...session,
    analysis: { status: 'success', analysis },
    applied: session.edits,
    resolved: [],
    stepsDone: {},
  };
}

function failed(session: Session, error: ApiError): Session {
  const previous = currentAnalysis(session.analysis);
  return {
    ...session,
    analysis: previous
      ? { status: 'partial', analysis: previous, error }
      : { status: 'error', error },
  };
}

function startRequest(session: Session, keepEdits: boolean): Session {
  return {
    ...session,
    phase: 'act',
    analysis: { status: 'loading', previous: keepEdits ? currentAnalysis(session.analysis) : null },
    edits: keepEdits ? session.edits : {},
    applied: keepEdits ? session.applied : {},
    resolved: keepEdits ? session.resolved : [],
    requestId: session.requestId + 1,
  };
}

function resolveConflict(
  session: Session,
  action: Extract<Action, { type: 'resolveConflict' }>,
): Session {
  const edits =
    action.key === 'other' ? session.edits : { ...session.edits, [action.key]: action.value };
  const resolved = session.resolved.includes(action.index)
    ? session.resolved
    : [...session.resolved, action.index];
  return { ...session, edits, resolved };
}

function toggleDone(
  done: Readonly<Record<number, string>>,
  index: number,
  at: string,
): Readonly<Record<number, string>> {
  if (done[index] === undefined) return { ...done, [index]: at };
  return Object.fromEntries(Object.entries(done).filter(([key]) => Number(key) !== index));
}

/** Pure reducer for the whole single-page journey. */
export function sessionReducer(session: Session, action: Action): Session {
  switch (action.type) {
    case 'setLanguage':
      return { ...session, language: action.language };
    case 'setText':
      return withDraft(session, { text: action.text });
    case 'setImage':
      return withDraft(session, { image: action.image });
    case 'setAudio':
      return withDraft(session, { audio: action.audio });
    case 'setHelpingOther':
      return withDraft(session, { helpingOther: action.helpingOther });
    case 'loadExample':
      return { ...session, draft: action.draft };
    case 'submit':
      return hasInput(session.draft) ? startRequest(session, false) : session;
    case 'reanalyze':
      return currentAnalysis(session.analysis) ? startRequest(session, true) : session;
    case 'received':
      return action.requestId === session.requestId ? received(session, action.analysis) : session;
    case 'failed':
      return action.requestId === session.requestId ? failed(session, action.error) : session;
    case 'editField':
      return { ...session, edits: { ...session.edits, [action.key]: action.value } };
    case 'resolveConflict':
      return resolveConflict(session, action);
    case 'toggleStepDone':
      return { ...session, stepsDone: toggleDone(session.stepsDone, action.index, action.at) };
    case 'goTo':
      return { ...session, phase: action.phase };
    case 'reset':
      return initialSession(session.language);
  }
}

function media(attachment: Attachment | null): { mimeType: string; data: string } | undefined {
  return attachment ? { mimeType: attachment.mimeType, data: attachment.data } : undefined;
}

/** The API request for the current session: original input plus any confirmed corrections. */
export function toRequest(session: Session): AnalyzeRequest {
  const corrections = Object.fromEntries(
    Object.entries(session.edits).filter(([, value]) => value.trim() !== ''),
  );
  return {
    text: session.draft.text,
    image: media(session.draft.image),
    audio: media(session.draft.audio),
    language: session.language,
    helpingOther: session.draft.helpingOther,
    corrections: Object.keys(corrections).length > 0 ? corrections : undefined,
  };
}
