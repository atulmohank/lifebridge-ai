import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

type BadgeTone = 'critical' | 'urgent' | 'moderate' | 'low' | 'source' | 'outdated';

const TONES: Readonly<Record<BadgeTone, string>> = {
  critical: 'bg-red-wash text-red-ink border-red-line',
  urgent: 'bg-amber-wash text-amber-ink border-amber-line',
  moderate: 'bg-amber-wash text-amber-ink border-amber-line border-dashed',
  low: 'bg-teal-wash text-teal-deep border-teal-line',
  source: 'bg-sand text-ink-soft border-sand-deep',
  outdated: 'bg-ink text-paper border-ink',
};

interface BadgeProps {
  readonly tone: BadgeTone;
  readonly icon?: IconName;
  readonly children: ReactNode;
  readonly size?: 'sm' | 'lg';
}

export function Badge({ tone, icon, children, size = 'sm' }: BadgeProps): React.JSX.Element {
  const sizing = size === 'lg' ? 'px-4 py-1.5 text-lg' : 'px-2.5 py-0.5 text-sm';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-pill border-2 font-bold ${sizing} ${TONES[tone]}`}
    >
      {icon && <Icon name={icon} className={size === 'lg' ? 'size-5' : 'size-4'} />}
      {children}
    </span>
  );
}
