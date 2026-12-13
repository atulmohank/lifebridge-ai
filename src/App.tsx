import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useStrings, LanguageContext } from './i18n/useStrings';
import { requestAnalysis } from './lib/api';
import { effectiveFields, isOutdated } from './lib/fields';
import { DEFAULT_SHARE_OPTIONS, buildReport, type ReportInput } from './lib/report';
import {
  currentAnalysis,
  initialSession,
  sessionReducer,
  toRequest,
  type Action,
  type Session,
} from './lib/session';
import { ActScreen } from './features/act/ActScreen';
import { DescribeScreen } from './features/describe/DescribeScreen';
import { HandoffScreen } from './features/handoff/HandoffScreen';
import { ShareSheet } from './features/handoff/ShareSheet';
import { Header } from './features/shell/Header';
import { StageStrip } from './features/shell/StageStrip';

function reportInputFor(session: Session): ReportInput | null {
  const analysis = currentAnalysis(session.analysis);
  if (!analysis) return null;
  return {
    analysis,
    fields: effectiveFields(analysis, session.edits),
    helpingOther: session.draft.helpingOther,
    outdated:
      isOutdated(analysis, session.edits, session.applied) || session.analysis.status === 'partial',
    actionsTaken: analysis.steps.flatMap((step, index) => {
      const at = session.stepsDone[index];
      return at ? [{ text: step.text, at }] : [];
    }),
  };
}

type Dispatch = (action: Action) => void;

/**
 * Wraps dispatch: when an action starts a request, the request is built from the next state
 * and its result is dispatched with the same id, so stale responses are ignored by the reducer.
 * Starting over or sending a new request cancels the one in flight.
 */
function useSessionWithRequests(): [Session, Dispatch] {
  const [session, dispatch] = useReducer(sessionReducer, 'en', initialSession);
  const inFlight = useRef<AbortController | null>(null);
  const run = useCallback((action: Action, current: Session): void => {
    dispatch(action);
    const next = sessionReducer(current, action);
    const startsRequest =
      next.analysis.status === 'loading' && next.requestId !== current.requestId;
    if (action.type === 'reset' || startsRequest) inFlight.current?.abort();
    if (!startsRequest) return;
    const controller = new AbortController();
    inFlight.current = controller;
    const { requestId } = next;
    void requestAnalysis(toRequest(next), fetch, controller.signal).then((response) =>
      dispatch(
        response.ok
          ? { type: 'received', requestId, analysis: response.analysis }
          : { type: 'failed', requestId, error: response.error },
      ),
    );
  }, []);
  return [session, (action) => run(action, session)];
}

export default function App(): React.JSX.Element {
  const [session, dispatch] = useSessionWithRequests();
  const [shareOpen, setShareOpen] = useState(false);
  const [shareOptions, setShareOptions] = useState(DEFAULT_SHARE_OPTIONS);
  const mainRef = useRef<HTMLElement>(null);
  const shownPhase = useRef(session.phase);

  useEffect(() => {
    document.documentElement.lang = session.language;
  }, [session.language]);

  // Move focus to the new screen's heading only when the screen changes, not on first load.
  useEffect(() => {
    if (shownPhase.current === session.phase) return;
    shownPhase.current = session.phase;
    mainRef.current?.querySelector('h1')?.focus();
    window.scrollTo({ top: 0 });
  }, [session.phase]);

  const analysis = currentAnalysis(session.analysis);
  const reportInput = useMemo(() => reportInputFor(session), [session]);
  const report = useMemo(
    () => (reportInput ? buildReport(reportInput, shareOptions) : ''),
    [reportInput, shareOptions],
  );

  return (
    <LanguageContext.Provider value={session.language}>
      <SkipLink />
      <Header onLanguageChange={(language) => dispatch({ type: 'setLanguage', language })} />
      <main
        id="main"
        ref={mainRef}
        className="no-print mx-auto flex max-w-6xl flex-col gap-8 px-4 pt-6 pb-16 sm:px-6 [&_h1]:outline-none"
      >
        <StageStrip phase={session.phase} />
        {session.phase === 'describe' && (
          <DescribeScreen
            draft={session.draft}
            onText={(text) => dispatch({ type: 'setText', text })}
            onImage={(image) => dispatch({ type: 'setImage', image })}
            onAudio={(audio) => dispatch({ type: 'setAudio', audio })}
            onHelpingOther={(value) => dispatch({ type: 'setHelpingOther', helpingOther: value })}
            onSubmit={() => dispatch({ type: 'submit' })}
            onLoadExample={(draft) => dispatch({ type: 'loadExample', draft })}
          />
        )}
        {session.phase === 'act' && (
          <ActScreen
            draft={session.draft}
            state={session.analysis}
            analysis={analysis}
            fields={analysis ? effectiveFields(analysis, session.edits) : null}
            outdated={analysis ? isOutdated(analysis, session.edits, session.applied) : false}
            resolved={session.resolved}
            stepsDone={session.stepsDone}
            onToggleDone={(index) => dispatch({ type: 'toggleStepDone', index, at: clockTime() })}
            onEdit={(key, value) => dispatch({ type: 'editField', key, value })}
            onResolve={(index, key, value) =>
              dispatch({ type: 'resolveConflict', index, key, value })
            }
            onReanalyze={() => dispatch({ type: 'reanalyze' })}
            onRetry={() => dispatch({ type: 'submit' })}
            onEditDescription={() => dispatch({ type: 'goTo', phase: 'describe' })}
            onHandoff={() => dispatch({ type: 'goTo', phase: 'handoff' })}
          />
        )}
        {session.phase === 'handoff' && reportInput && (
          <HandoffScreen
            input={reportInput}
            onHelpingOther={(value) => dispatch({ type: 'setHelpingOther', helpingOther: value })}
            onBack={() => dispatch({ type: 'goTo', phase: 'act' })}
            onStartOver={() => dispatch({ type: 'reset' })}
            onOpenShare={() => setShareOpen(true)}
          />
        )}
        <Footer />
      </main>
      {reportInput && (
        <>
          <ShareSheet
            open={shareOpen}
            onClose={() => setShareOpen(false)}
            options={shareOptions}
            onOptions={setShareOptions}
            report={report}
            hasNames={reportInput.analysis.identifyingNames.length > 0}
            hasLocation={reportInput.fields.location.value !== null}
          />
          <pre className="print-only hidden font-sans text-base whitespace-pre-wrap">{report}</pre>
        </>
      )}
    </LanguageContext.Provider>
  );
}

function clockTime(): string {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function SkipLink(): React.JSX.Element {
  const t = useStrings();
  return (
    <a
      href="#main"
      className="sr-only z-50 rounded-pill bg-teal-deep px-4 py-2 text-paper focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
    >
      {t.skipToMain}
    </a>
  );
}

function Footer(): React.JSX.Element {
  const t = useStrings();
  return <footer className="border-t border-sand pt-6 text-sm text-ink-soft">{t.footer}</footer>;
}
