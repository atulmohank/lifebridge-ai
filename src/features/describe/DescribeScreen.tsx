import { useStrings } from '../../i18n/useStrings';
import type { Draft } from '../../lib/session';
import { Composer, type ComposerProps } from './Composer';
import { Examples } from './Examples';

interface DescribeScreenProps extends ComposerProps {
  readonly onLoadExample: (draft: Draft) => void;
}

export function DescribeScreen(props: DescribeScreenProps): React.JSX.Element {
  const t = useStrings();
  const { onLoadExample, ...composer } = props;
  const how = [t.howDescribe, t.howAct, t.howHandoff];

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:gap-12">
      <div className="flex flex-col gap-6">
        <div>
          <h1
            tabIndex={-1}
            className="text-4xl leading-tight font-bold tracking-tight text-teal-deep sm:text-5xl"
          >
            {t.describeTitle}
          </h1>
          <p className="mt-3 max-w-[60ch] text-lg text-ink-soft">{t.describeLead}</p>
        </div>
        <Composer {...composer} />
      </div>

      <aside className="flex flex-col gap-8 lg:pt-28">
        <Examples onLoad={onLoadExample} />
        <section aria-labelledby="how-title" className="border-t-2 border-sand pt-6">
          <h2 id="how-title" className="text-lg font-bold">
            {t.howTitle}
          </h2>
          <ol className="mt-3 flex flex-col gap-3">
            {how.map((line, index) => (
              <li key={line} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-teal-wash font-bold text-teal-deep">
                  {index + 1}
                </span>
                <span>{line}</span>
              </li>
            ))}
          </ol>
        </section>
      </aside>
    </div>
  );
}
