import type { Phase } from '../../lib/session';
import { useStrings } from '../../i18n/useStrings';
import { Icon } from '../../components/ui/Icon';

const ORDER: readonly Phase[] = ['describe', 'act', 'handoff'];

function stageState(index: number, current: number): 'done' | 'current' | 'todo' {
  if (index < current) return 'done';
  return index === current ? 'current' : 'todo';
}

/**
 * Describe → Act → Hand off, drawn as a bridge: one arch spanning three stops.
 * The current stop is coral, finished stops are teal with a check.
 */
export function StageStrip({ phase }: { readonly phase: Phase }): React.JSX.Element {
  const t = useStrings();
  const labels: Readonly<Record<Phase, string>> = {
    describe: t.stageDescribe,
    act: t.stageAct,
    handoff: t.stageHandoff,
  };
  const current = ORDER.indexOf(phase);

  return (
    <nav aria-label={t.stagesLabel} className="no-print relative mx-auto w-full max-w-md">
      <svg
        viewBox="0 0 300 40"
        preserveAspectRatio="none"
        className="absolute inset-x-[16.6%] top-0 h-7 w-[66.8%]"
        aria-hidden="true"
      >
        <path d="M0 36 Q150 -14 300 36" fill="none" className="stroke-teal-line" strokeWidth="2" />
        <path
          d="M0 36 Q150 -14 300 36"
          fill="none"
          className="stroke-teal transition-[stroke-dashoffset] duration-700"
          strokeWidth="3"
          pathLength={100}
          strokeDasharray="100"
          strokeDashoffset={100 - current * 50}
        />
      </svg>
      <ol className="relative grid grid-cols-3 text-center text-sm">
        {ORDER.map((stage, index) => {
          const state = stageState(index, current);
          return (
            <li
              key={stage}
              aria-current={state === 'current' ? 'step' : undefined}
              className="flex flex-col items-center gap-1 pt-4"
            >
              <span
                className={`grid size-7 place-items-center rounded-full border-2 ${DOT[state]}`}
              >
                {state === 'done' && <Icon name="check" className="size-4" />}
              </span>
              <span className={state === 'todo' ? 'text-ink-soft' : 'font-bold text-ink'}>
                {labels[stage]}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

const DOT = {
  done: 'border-teal bg-teal text-paper',
  current: 'border-coral bg-coral ring-4 ring-coral-wash',
  todo: 'border-teal-line bg-ivory',
} as const;
