import type { Step } from '../../../shared/schema';
import { Badge } from '../../components/ui/Badge';
import { Card, UnverifiedNote } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { useLanguage, useStrings } from '../../i18n/useStrings';
import { useSpeech } from '../../lib/useSpeech';
import { SourceTag } from './SourceTag';

interface DoThisNowProps {
  readonly steps: readonly Step[];
  readonly outdated: boolean;
  readonly stepsDone: Readonly<Record<number, string>>;
  readonly onToggleDone: (index: number) => void;
}

function DoneToggle({
  index,
  doneAt,
  onToggle,
}: {
  readonly index: number;
  readonly doneAt: string | undefined;
  readonly onToggle: (index: number) => void;
}): React.JSX.Element {
  const t = useStrings();
  return (
    <button
      type="button"
      aria-pressed={doneAt !== undefined}
      onClick={() => onToggle(index)}
      className="inline-flex min-h-11 items-center gap-2 rounded-pill border-2 border-teal-line px-4 text-base font-bold text-paper aria-pressed:border-paper aria-pressed:bg-paper aria-pressed:text-teal-deep"
    >
      <Icon name="check" className="size-4" />
      {doneAt ? t.doneAt(doneAt) : t.markDone}
    </button>
  );
}

/** The hero: step one, large and alone. The rest wait behind "See all steps". */
export function DoThisNow({
  steps,
  outdated,
  stepsDone,
  onToggleDone,
}: DoThisNowProps): React.JSX.Element {
  const t = useStrings();
  const speech = useSpeech(useLanguage());
  const [first, ...rest] = steps;
  if (!first) return <></>;

  return (
    <Card as="section" tone="hero" labelledBy="do-now-title" className="animate-rise relative">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="do-now-title" className="text-lg font-bold text-coral-soft">
          {t.doThisNow}
        </h2>
        {outdated && (
          <Badge tone="outdated" icon="alert">
            {t.outdatedTag}
          </Badge>
        )}
      </div>
      <p className="mt-3 text-3xl leading-snug font-bold text-balance sm:text-4xl">{first.text}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <SourceTag source={first.source} />
        <DoneToggle index={0} doneAt={stepsDone[0]} onToggle={onToggleDone} />
        {speech.supported && (
          <button
            type="button"
            onClick={() =>
              speech.speaking ? speech.stop() : speech.speak(steps.map((s) => s.text))
            }
            className="inline-flex min-h-11 items-center gap-2 rounded-pill px-2 text-base font-bold text-teal-wash underline underline-offset-4"
          >
            <Icon name={speech.speaking ? 'stop' : 'speaker'} className="size-4" />
            {speech.speaking ? t.stopReading : t.readAloud}
          </button>
        )}
      </div>

      {rest.length > 0 && (
        <details className="group mt-5 border-t border-teal pt-4">
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-bold text-teal-wash underline underline-offset-4">
            {t.seeAllSteps(steps.length)}
          </summary>
          <ol
            start={2}
            className="mt-3 flex list-decimal flex-col gap-4 pl-7 text-lg marker:font-bold marker:text-coral-soft"
          >
            {rest.map((step, i) => (
              <li key={step.text}>
                <span>{step.text}</span>
                <span className="mt-2 flex flex-wrap items-center gap-2">
                  <SourceTag source={step.source} />
                  <DoneToggle index={i + 1} doneAt={stepsDone[i + 1]} onToggle={onToggleDone} />
                </span>
              </li>
            ))}
          </ol>
        </details>
      )}
      <UnverifiedNote onDark />
    </Card>
  );
}
