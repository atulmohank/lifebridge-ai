import type { Urgency } from '../../../shared/schema';
import { Badge } from '../../components/ui/Badge';
import type { IconName } from '../../components/ui/Icon';
import { Icon } from '../../components/ui/Icon';
import { useStrings } from '../../i18n/useStrings';

const ICONS: Readonly<Record<Urgency, IconName>> = {
  critical: 'alert',
  urgent: 'alert',
  moderate: 'shield',
  low: 'check',
};

interface UrgencyBlockProps {
  readonly urgency: Urgency;
  readonly reason: string;
  readonly warnings: readonly string[];
}

/** Urgency as colour + icon + word, with a one-line reason and any essential warnings. */
export function UrgencyBlock({ urgency, reason, warnings }: UrgencyBlockProps): React.JSX.Element {
  const t = useStrings();
  return (
    <section aria-labelledby="urgency-title" className="flex flex-col gap-3">
      <h2 id="urgency-title" className="sr-only">
        {t.urgencyLabel}
      </h2>
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone={urgency} icon={ICONS[urgency]} size="lg">
          {t.urgencyLabel}: {t.urgency[urgency]}
        </Badge>
        <span className="text-sm text-ink-soft">{t.aiLabel}</span>
      </div>
      <p className="text-lg">{reason}</p>
      {warnings.length > 0 && (
        <div className="rounded-card border-2 border-amber-line bg-amber-wash p-4">
          <p className="flex items-center gap-2 font-bold text-amber-ink">
            <Icon name="alert" />
            {t.warningsTitle}
          </p>
          <ul className="mt-2 list-disc pl-6">
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
