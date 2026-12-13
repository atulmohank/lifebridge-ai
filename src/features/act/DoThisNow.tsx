import type { Step } from '../../../shared/schema';
import { Badge } from '../../components/ui/Badge';
import { Card, UnverifiedNote } from '../../components/ui/Card';
import { useStrings } from '../../i18n/useStrings';
import { SourceTag } from './SourceTag';

interface DoThisNowProps {
  readonly steps: readonly Step[];
  readonly outdated: boolean;
}

/** The hero: step one, large and alone. The rest wait behind "See all steps". */
export function DoThisNow({ steps, outdated }: DoThisNowProps): React.JSX.Element {
  const t = useStrings();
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
      <div className="mt-3">
        <SourceTag source={first.source} />
      </div>

      {rest.length > 0 && (
        <details className="group mt-5 border-t border-teal pt-4">
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-bold text-teal-wash underline underline-offset-4">
            {t.seeAllSteps(steps.length)}
          </summary>
          <ol
            start={2}
            className="mt-3 flex list-decimal flex-col gap-3 pl-7 text-lg marker:font-bold marker:text-coral-soft"
          >
            {rest.map((step) => (
              <li key={step.text}>
                {step.text} <SourceTag source={step.source} />
              </li>
            ))}
          </ol>
        </details>
      )}
      <UnverifiedNote onDark />
    </Card>
  );
}
