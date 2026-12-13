import { useEffect, useState } from 'react';
import type { Strings } from '../../i18n/strings';
import { useStrings } from '../../i18n/useStrings';

type Stage = 'sending' | 'analyzing' | 'slow';

function statusText(stage: Stage, reanalysis: boolean, t: Strings): string {
  if (stage === 'slow') return t.statusSlow;
  if (reanalysis) return t.statusReanalyzing;
  return stage === 'sending' ? t.statusSending : t.statusAnalyzing;
}

const SLOW_AFTER_MS = 9000;
const SECOND_PHASE_MS = 1800;

/** Honest progress text. The only live region on the Act screen while a request runs. */
export function StatusLine({ reanalysis }: { readonly reanalysis: boolean }): React.JSX.Element {
  const t = useStrings();
  const [stage, setStage] = useState<Stage>('sending');

  useEffect(() => {
    const second = window.setTimeout(() => setStage('analyzing'), SECOND_PHASE_MS);
    const slow = window.setTimeout(() => setStage('slow'), SLOW_AFTER_MS);
    return () => {
      window.clearTimeout(second);
      window.clearTimeout(slow);
    };
  }, []);

  const text = statusText(stage, reanalysis, t);

  return (
    <p
      role="status"
      className="flex items-center gap-3 rounded-card bg-teal-wash px-5 py-4 text-lg font-bold text-teal-deep"
    >
      <span className="animate-breathe size-3 shrink-0 rounded-full bg-teal" aria-hidden="true" />
      {text}
    </p>
  );
}
