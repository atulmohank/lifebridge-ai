import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

type Variant = 'primary' | 'secondary' | 'quiet' | 'emergency';
type Size = 'md' | 'lg';

const BASE =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-pill font-bold ' +
  'no-underline ' +
  'transition-colors disabled:cursor-not-allowed disabled:opacity-50 select-none';

const VARIANTS: Readonly<Record<Variant, string>> = {
  primary: 'bg-teal text-paper hover:bg-teal-deep',
  secondary: 'border-2 border-teal bg-paper text-teal hover:bg-teal-wash',
  quiet: 'text-teal underline-offset-4 hover:underline',
  emergency: 'bg-teal-deep text-paper hover:bg-ink',
};

const SIZES: Readonly<Record<Size, string>> = {
  md: 'min-h-12 px-5 text-base',
  lg: 'min-h-14 px-7 text-lg',
};

function buttonClass(variant: Variant = 'primary', size: Size = 'md'): string {
  return `${BASE} ${VARIANTS[variant]} ${SIZES[size]}`;
}

interface CommonProps {
  readonly children: ReactNode;
  readonly variant?: Variant;
  readonly size?: Size;
  readonly icon?: IconName;
  readonly className?: string;
}

interface ButtonProps extends CommonProps {
  readonly onClick?: () => void;
  readonly type?: 'button' | 'submit';
  readonly disabled?: boolean;
  readonly ariaPressed?: boolean;
  readonly ariaDescribedBy?: string;
  /** Only when the visible text needs context; it must start with the visible text. */
  readonly ariaLabel?: string;
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  className = '',
  onClick,
  type = 'button',
  disabled = false,
  ariaPressed,
  ariaDescribedBy,
  ariaLabel,
}: ButtonProps): React.JSX.Element {
  return (
    <button
      type={type}
      aria-label={ariaLabel}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={ariaPressed}
      aria-describedby={ariaDescribedBy}
      className={`${buttonClass(variant, size)} ${className}`}
    >
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

interface LinkButtonProps extends CommonProps {
  readonly href: string;
  readonly ariaLabel?: string;
  readonly external?: boolean;
}

export function LinkButton({
  children,
  href,
  variant = 'primary',
  size = 'md',
  icon,
  className = '',
  ariaLabel,
  external = false,
}: LinkButtonProps): React.JSX.Element {
  return (
    <a
      href={href}
      aria-label={ariaLabel}
      className={`${buttonClass(variant, size)} ${className}`}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {icon && <Icon name={icon} />}
      {children}
    </a>
  );
}
