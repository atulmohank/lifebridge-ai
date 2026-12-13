import type { ApiError } from '../../../shared/schema';
import { Button, LinkButton } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { useStrings } from '../../i18n/useStrings';

interface FallbackProps {
  readonly error: ApiError;
  readonly onRetry: () => void;
  readonly onEdit: () => void;
}

/** No-AI fallback: the person can still call 112 and still sees their own input. */
export function Fallback({ error, onRetry, onEdit }: FallbackProps): React.JSX.Element {
  const t = useStrings();
  return (
    <Card as="section" labelledBy="fallback-title" className="flex flex-col gap-4">
      <h2 id="fallback-title" className="text-2xl font-bold text-teal-deep">
        {t.fallbackTitle}
      </h2>
      <p role="alert" className="text-lg">
        {t.errorMessages[error.code]}
      </p>
      <p className="text-lg font-bold">{t.fallbackLead}</p>
      <div className="flex flex-wrap gap-3">
        <LinkButton href="tel:112" variant="emergency" size="lg" icon="phone">
          {t.call112}
        </LinkButton>
        {error.retryable && (
          <Button variant="secondary" size="lg" onClick={onRetry}>
            {t.retry}
          </Button>
        )}
        <Button variant="quiet" icon="edit" onClick={onEdit}>
          {t.editDescription}
        </Button>
      </div>
    </Card>
  );
}
