import { EMERGENCY_RESOURCE_ID } from '../../../shared/resources';
import type { Analysis, FieldKey, Fields } from '../../../shared/schema';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { useStrings } from '../../i18n/useStrings';
import type { AnalysisState, Draft } from '../../lib/session';
import { DoThisNow } from './DoThisNow';
import { Fallback } from './Fallback';
import { InputSummary } from './InputSummary';
import { Resources } from './Resources';
import { ReviewPanel } from './ReviewPanel';
import { StatusLine } from './StatusLine';
import { UrgencyBlock } from './UrgencyBlock';

export interface ActScreenProps {
  readonly draft: Draft;
  readonly state: AnalysisState;
  readonly analysis: Analysis | null;
  readonly fields: Fields | null;
  readonly outdated: boolean;
  readonly resolved: readonly number[];
  readonly stepsDone: Readonly<Record<number, string>>;
  readonly onToggleDone: (index: number) => void;
  readonly onEdit: (key: FieldKey, value: string) => void;
  readonly onResolve: (index: number, key: FieldKey | 'other', value: string) => void;
  readonly onReanalyze: () => void;
  readonly onRetry: () => void;
  readonly onEditDescription: () => void;
  readonly onHandoff: () => void;
}

function ConflictNotice({ count }: { readonly count: number }): React.JSX.Element | null {
  const t = useStrings();
  if (count === 0) return null;
  return (
    <p className="flex items-start gap-2 rounded-card border-2 border-amber-line bg-amber-wash px-5 py-3 font-bold text-amber-ink">
      <Icon name="alert" className="mt-1 size-5 shrink-0" />
      <span>
        {t.conflictPending}{' '}
        <a href="#review" className="underline underline-offset-4">
          {t.conflictJump}
        </a>
      </span>
    </p>
  );
}

/** Act: urgency, the first action, the review panel and official contacts. */
export function ActScreen(props: ActScreenProps): React.JSX.Element {
  const t = useStrings();
  const { draft, state, analysis, fields, outdated } = props;
  const loading = state.status === 'loading';
  const unresolved = analysis
    ? analysis.contradictions.filter((_, i) => !props.resolved.includes(i)).length
    : 0;
  const stale = outdated || state.status === 'partial';

  return (
    <div className="flex flex-col gap-6">
      <h1 tabIndex={-1} className="text-4xl font-bold tracking-tight text-teal-deep sm:text-5xl">
        {t.actTitle}
      </h1>
      <InputSummary draft={draft} defaultOpen={state.status === 'error'} />
      {loading && <StatusLine reanalysis={analysis !== null} />}

      {state.status === 'error' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-10">
          <Fallback error={state.error} onRetry={props.onRetry} onEdit={props.onEditDescription} />
          <Resources ids={[EMERGENCY_RESOURCE_ID]} />
        </div>
      )}

      {analysis && fields && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-10">
          <div className="flex flex-col gap-6">
            <UrgencyBlock
              urgency={analysis.urgency}
              reason={analysis.urgencyReason}
              warnings={analysis.warnings}
            />
            <ConflictNotice count={unresolved} />
            <DoThisNow
              steps={analysis.steps}
              outdated={stale}
              stepsDone={props.stepsDone}
              onToggleDone={props.onToggleDone}
            />
            {analysis.heard && (
              <p className="rounded-card bg-paper p-4 text-ink-soft">
                <span className="font-bold text-ink">{t.heardTitle}: </span>
                {analysis.heard}
              </p>
            )}
            <Button
              size="lg"
              variant={stale ? 'secondary' : 'primary'}
              onClick={props.onHandoff}
              disabled={loading}
              className="self-start"
            >
              {t.toHandoff}
            </Button>
            <Resources ids={analysis.resourceIds} />
          </div>

          <div className="flex flex-col gap-6">
            <ReviewPanel
              fields={fields}
              missing={analysis.missingDetails}
              contradictions={analysis.contradictions}
              resolved={props.resolved}
              outdated={outdated}
              reanalysisFailed={state.status === 'partial'}
              busy={loading}
              onEdit={props.onEdit}
              onResolve={props.onResolve}
              onReanalyze={props.onReanalyze}
            />
          </div>
        </div>
      )}
    </div>
  );
}
