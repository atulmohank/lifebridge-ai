import type { UiLanguage } from '../../../shared/schema';
import { LinkButton } from '../../components/ui/Button';
import { useLanguage, useStrings } from '../../i18n/useStrings';

interface HeaderProps {
  readonly onLanguageChange: (language: UiLanguage) => void;
}

const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'EN', name: 'English' },
  { value: 'hi', label: 'हिं', name: 'हिंदी' },
] as const;

/** Sticky bar on every screen: the emergency call and the language switch are never hidden. */
export function Header({ onLanguageChange }: HeaderProps): React.JSX.Element {
  const t = useStrings();
  const language = useLanguage();

  return (
    <header className="no-print sticky top-0 z-30 border-b border-sand bg-ivory/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
        <p className="flex items-center gap-2 text-lg font-bold text-teal-deep">
          <BridgeMark />
          <span className="max-[419px]:sr-only">{t.appName}</span>
        </p>
        <div className="flex items-center gap-2 sm:gap-3">
          <LinkButton href="tel:112" variant="emergency" icon="phone" ariaLabel={t.call112Long}>
            {t.call112}
          </LinkButton>
          <fieldset className="flex rounded-pill border-2 border-teal-line bg-paper p-0.5">
            <legend className="sr-only">{t.languageLabel}</legend>
            {LANGUAGE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                lang={option.value}
                aria-pressed={language === option.value}
                onClick={() => onLanguageChange(option.value)}
                className="min-h-11 min-w-11 rounded-pill px-2 text-base font-bold text-teal aria-pressed:bg-teal aria-pressed:text-paper"
              >
                {option.label}
                <span className="sr-only"> {option.name}</span>
              </button>
            ))}
          </fieldset>
        </div>
      </div>
    </header>
  );
}

function BridgeMark(): React.JSX.Element {
  return (
    <svg viewBox="0 0 32 20" className="h-5 w-8" aria-hidden="true">
      <path
        d="M2 17 Q16 -2 30 17"
        fill="none"
        className="stroke-coral"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M2 17 H30" className="stroke-teal-deep" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
