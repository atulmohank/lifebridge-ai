import { resourcesForIds } from '../../../shared/resources';
import { LinkButton } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { useLanguage, useStrings } from '../../i18n/useStrings';

function formatDate(iso: string, language: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** Official contacts from the verified directory. Visually distinct from AI output. */
export function Resources({ ids }: { readonly ids: readonly string[] }): React.JSX.Element {
  const t = useStrings();
  const language = useLanguage();
  const resources = resourcesForIds(ids);

  return (
    <section aria-labelledby="resources-title" className="flex flex-col gap-3">
      <div>
        <h2 id="resources-title" className="flex items-center gap-2 text-xl font-bold">
          <Icon name="shield" className="size-6 text-teal" />
          {t.resourcesTitle}
        </h2>
        <p className="text-ink-soft">{t.resourcesLead}</p>
      </div>
      <ul className="flex flex-col gap-3">
        {resources.map((resource) => (
          <li key={resource.id}>
            <Card tone="official" className="flex flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-teal">{t.officialLabel}</p>
                  <h3 className="text-lg font-bold">{resource.name}</h3>
                  <p className="text-ink-soft">{resource.purpose}</p>
                  <p className="text-sm text-ink-soft">{resource.jurisdiction}</p>
                </div>
                <p className="text-4xl font-bold tracking-tight text-teal-deep">
                  {resource.number}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <LinkButton href={`tel:${resource.number}`} variant="emergency" icon="phone">
                  {t.callNumber(resource.number)}
                </LinkButton>
                <a
                  href={resource.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-1 text-sm text-teal underline underline-offset-4"
                >
                  <Icon name="link" className="size-4" />
                  {t.resourceSource}: {new URL(resource.sourceUrl).hostname}
                </a>
                <span className="text-sm text-ink-soft">
                  {t.resourceChecked(formatDate(resource.verifiedAt, language))}
                </span>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
