import { useId, useState } from 'react';
import { Button, LinkButton } from '../../components/ui/Button';
import { Sheet } from '../../components/ui/Sheet';
import type { Strings } from '../../i18n/strings';
import { ScrollText } from '../../components/ui/ScrollText';
import { useStrings } from '../../i18n/useStrings';
import { whatsappUrl, type ShareOptions } from '../../lib/report';

interface ShareSheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly options: ShareOptions;
  readonly onOptions: (options: ShareOptions) => void;
  readonly report: string;
  readonly hasNames: boolean;
  readonly hasLocation: boolean;
}

type CopyState = 'idle' | 'copied' | 'failed';

function copyMessage(state: CopyState, t: Strings): string {
  if (state === 'copied') return t.copied;
  return state === 'failed' ? t.copyFailed : '';
}

/** Review-before-sharing: exclude identifying details, see the exact text, then share. */
export function ShareSheet(props: ShareSheetProps): React.JSX.Element {
  const { open, onClose, options, onOptions, report } = props;
  const t = useStrings();
  const phoneId = useId();
  const previewId = useId();
  const [phone, setPhone] = useState('');
  const [includePhone, setIncludePhone] = useState(false);
  const [copy, setCopy] = useState<CopyState>('idle');

  const update = (next: Partial<ShareOptions>): void => {
    setCopy('idle');
    onOptions({ ...options, ...next });
  };

  const copyReport = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(report);
      setCopy('copied');
    } catch {
      setCopy('failed');
    }
  };

  const checkbox = 'size-6 accent-teal';
  const row = 'flex min-h-12 cursor-pointer items-center gap-3 text-lg';

  return (
    <Sheet open={open} onClose={onClose} title={t.shareSheetTitle}>
      <p className="text-ink-soft">{t.shareSheetLead}</p>
      <fieldset className="mt-4 flex flex-col gap-1">
        <legend className="sr-only">{t.shareSheetTitle}</legend>
        {props.hasNames && (
          <label className={row}>
            <input
              type="checkbox"
              className={checkbox}
              checked={options.excludeNames}
              onChange={(e) => update({ excludeNames: e.target.checked })}
            />
            {t.excludeNames}
          </label>
        )}
        {props.hasLocation && (
          <label className={row}>
            <input
              type="checkbox"
              className={checkbox}
              checked={options.excludeLocation}
              onChange={(e) => update({ excludeLocation: e.target.checked })}
            />
            {t.excludeLocation}
          </label>
        )}
        <label className={row}>
          <input
            type="checkbox"
            className={checkbox}
            checked={includePhone}
            onChange={(e) => {
              setIncludePhone(e.target.checked);
              update({ callbackPhone: e.target.checked ? phone : null });
            }}
          />
          {t.includePhone}
        </label>
        {includePhone && (
          <div className="ml-9 flex flex-col gap-1">
            <label htmlFor={phoneId} className="font-bold">
              {t.phoneLabel}
            </label>
            <input
              id={phoneId}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={20}
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                update({ callbackPhone: e.target.value });
              }}
              className="max-w-xs rounded-xl border-2 border-sand-deep bg-paper px-3 py-2 text-lg"
            />
          </div>
        )}
      </fieldset>

      <h3 id={previewId} className="mt-5 font-bold">
        {t.preview}
      </h3>
      <ScrollText
        text={report}
        labelledBy={previewId}
        className="mt-2 max-h-72 border-2 border-sand bg-paper"
      />

      <div className="mt-5 flex flex-wrap gap-3">
        <Button icon="copy" onClick={() => void copyReport()}>
          {t.copy}
        </Button>
        <LinkButton href={whatsappUrl(report)} variant="secondary" icon="share" external>
          {t.whatsapp}
        </LinkButton>
        <Button variant="secondary" icon="print" onClick={() => window.print()}>
          {t.print}
        </Button>
      </div>
      <p role="status" className="mt-3 min-h-7 font-bold text-teal-deep">
        {copyMessage(copy, t)}
      </p>
    </Sheet>
  );
}
