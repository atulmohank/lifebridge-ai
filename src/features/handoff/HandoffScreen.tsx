import { Badge } from '../../components/ui/Badge';
import { Button, LinkButton } from '../../components/ui/Button';
import { Card, UnverifiedNote } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { ScrollText } from '../../components/ui/ScrollText';
import { useStrings } from '../../i18n/useStrings';
import {
  DEFAULT_SHARE_OPTIONS,
  buildCallScript,
  buildReport,
  type ReportInput,
} from '../../lib/report';

interface HandoffScreenProps {
  readonly input: ReportInput;
  readonly onHelpingOther: (value: boolean) => void;
  readonly onBack: () => void;
  readonly onStartOver: () => void;
  readonly onOpenShare: () => void;
}

/** Hand off: a bilingual call script and a structured report, both built from current facts. */
export function HandoffScreen(props: HandoffScreenProps): React.JSX.Element {
  const t = useStrings();
  const { input } = props;
  const scripts = [
    { lang: 'en', label: t.scriptEn, text: buildCallScript(input, 'en') },
    { lang: 'hi', label: t.scriptHi, text: buildCallScript(input, 'hi') },
  ] as const;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 tabIndex={-1} className="text-4xl font-bold tracking-tight text-teal-deep sm:text-5xl">
          {t.handoffTitle}
        </h1>
        <p className="max-w-[60ch] text-lg text-ink-soft">{t.handoffLead}</p>
        {input.outdated && (
          <p className="flex flex-col items-start gap-2">
            <Badge tone="outdated" icon="alert">
              {t.outdatedTag}
            </Badge>
            <span>{t.reanalyzeFailed}</span>
          </p>
        )}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-10">
        <Card as="section" tone="ai" labelledBy="script-title" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="script-title" className="text-2xl font-bold">
              {t.scriptTitle}
            </h2>
            <LinkButton href="tel:112" variant="emergency" icon="phone">
              {t.call112}
            </LinkButton>
          </div>
          {scripts.map((script) => (
            <div key={script.lang} className="rounded-2xl bg-ivory p-4">
              <h3 className="text-sm font-bold text-teal">{script.label}</h3>
              <p lang={script.lang} className="mt-1 text-xl leading-relaxed">
                {script.text}
              </p>
            </div>
          ))}
          <label className="flex min-h-12 cursor-pointer items-center gap-3 text-lg">
            <input
              type="checkbox"
              checked={input.helpingOther}
              onChange={(event) => props.onHelpingOther(event.target.checked)}
              className="size-6 accent-teal"
            />
            {t.helpingOther}
          </label>
          <UnverifiedNote />
        </Card>

        <ReportCard input={input} onOpenShare={props.onOpenShare} />
      </div>

      <p className="flex items-center gap-2 font-bold text-teal-deep">
        <Icon name="shield" />
        {t.notDispatched}
      </p>
      <div className="no-print flex flex-wrap gap-3">
        <Button variant="secondary" icon="arrowLeft" onClick={props.onBack}>
          {t.backToPlan}
        </Button>
        <Button variant="quiet" onClick={props.onStartOver}>
          {t.startOver}
        </Button>
      </div>
    </div>
  );
}

function ReportCard({
  input,
  onOpenShare,
}: {
  readonly input: ReportInput;
  readonly onOpenShare: () => void;
}): React.JSX.Element {
  const t = useStrings();
  return (
    <Card as="section" labelledBy="report-title" className="flex flex-col gap-4">
      <h2 id="report-title" className="text-2xl font-bold">
        {t.reportTitle}
      </h2>
      <ScrollText
        text={buildReport(input, DEFAULT_SHARE_OPTIONS)}
        labelledBy="report-title"
        className="max-h-96 bg-ivory"
      />
      <Button size="lg" icon="share" onClick={onOpenShare}>
        {t.reviewShare}
      </Button>
    </Card>
  );
}
