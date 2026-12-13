import type { ReactNode } from 'react';
import { useStrings } from '../../i18n/useStrings';
import { Icon } from './Icon';

type Tone = 'plain' | 'ai' | 'official' | 'hero';

const TONES: Readonly<Record<Tone, string>> = {
  plain: 'bg-paper shadow-lift',
  ai: 'bg-paper shadow-lift border-l-4 border-dotted border-coral',
  official: 'bg-paper border-4 border-double border-teal-line',
  hero: 'bg-teal-deep text-paper',
};

interface CardProps {
  readonly children: ReactNode;
  readonly tone?: Tone;
  readonly className?: string;
  readonly as?: 'section' | 'div' | 'article';
  readonly labelledBy?: string;
  readonly id?: string;
  /** Lets in-page links (e.g. "#review") move keyboard focus here. */
  readonly focusTarget?: boolean;
}

export function Card({
  children,
  tone = 'plain',
  className = '',
  as: Tag = 'div',
  labelledBy,
  id,
  focusTarget = false,
}: CardProps): React.JSX.Element {
  return (
    <Tag
      id={id}
      tabIndex={focusTarget ? -1 : undefined}
      aria-labelledby={labelledBy}
      className={`rounded-card p-5 sm:p-6 ${TONES[tone]} ${className}`}
    >
      {children}
    </Tag>
  );
}

/** Footer line on every piece of AI output. */
export function UnverifiedNote({
  onDark = false,
}: {
  readonly onDark?: boolean;
}): React.JSX.Element {
  const t = useStrings();
  const color = onDark ? 'text-teal-wash' : 'text-coral-ink';
  return (
    <p className={`mt-4 flex items-center gap-2 text-sm font-bold ${color}`}>
      <Icon name="alert" className="size-4 shrink-0" />
      {t.unverified}
    </p>
  );
}
