import { useId } from 'react';
import type { Contradiction, FieldKey, Fields } from '../../../shared/schema';
import { FIELD_KEYS } from '../../../shared/schema';
import { FIELD_MAX_CHARS, fieldTooLong } from '../../../shared/limits';
import { Button } from '../../components/ui/Button';
import { Card, UnverifiedNote } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import type { Strings } from '../../i18n/strings';
import { useStrings } from '../../i18n/useStrings';
import { SourceTag } from './SourceTag';

export interface ReviewPanelProps {
  readonly fields: Fields;
  readonly missing: readonly string[];
  readonly contradictions: readonly Contradiction[];
  readonly resolved: readonly number[];
  readonly outdated: boolean;
  readonly reanalysisFailed: boolean;
  readonly busy: boolean;
  readonly onEdit: (key: FieldKey, value: string) => void;
  readonly onResolve: (index: number, key: FieldKey | 'other', value: string) => void;
  readonly onReanalyze: () => void;
}

function fieldLabel(key: FieldKey, t: Strings): string {
  const labels: Readonly<Record<FieldKey, string>> = {
    location: t.fieldLocation,
    affected: t.fieldAffected,
    incident: t.fieldIncident,
    peopleCount: t.fieldPeopleCount,
  };
  return labels[key];
}

/** A value the person typed or chose that is too long to send: flagged, never cut short. */
function tooLong(key: FieldKey, fields: Fields): boolean {
  const field = fields[key];
  return field.source === 'user' && fieldTooLong(key, field.value ?? '');
}

function FieldRow({
  fieldKey,
  fields,
  onEdit,
}: {
  readonly fieldKey: FieldKey;
  readonly fields: Fields;
  readonly onEdit: ReviewPanelProps['onEdit'];
}): React.JSX.Element {
  const t = useStrings();
  const id = useId();
  const field = fields[fieldKey];
  const multiline = fieldKey !== 'peopleCount';
  const rows = fieldKey === 'incident' ? 3 : 2;
  const invalid = tooLong(fieldKey, fields);
  const errorId = `${id}-error`;
  const validity = {
    'aria-invalid': invalid || undefined,
    'aria-describedby': invalid ? errorId : undefined,
  };
  const inputClass =
    'w-full rounded-xl border-2 border-sand-deep bg-ivory px-3 py-2 text-lg focus:border-teal';

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={id} className="font-bold">
          {fieldLabel(fieldKey, t)}
        </label>
        <SourceTag source={field.source} />
      </div>
      {multiline ? (
        <textarea
          id={id}
          rows={rows}
          value={field.value ?? ''}
          placeholder={t.unknown}
          onChange={(event) => onEdit(fieldKey, event.target.value)}
          className={`${inputClass} field-sizing-content resize-none wrap-anywhere`}
          {...validity}
        />
      ) : (
        <input
          id={id}
          type="text"
          inputMode="numeric"
          value={field.value ?? ''}
          placeholder={t.unknown}
          onChange={(event) => onEdit(fieldKey, event.target.value)}
          className={inputClass}
          {...validity}
        />
      )}
      {invalid && (
        <p id={errorId} className="flex items-center gap-2 font-bold text-amber-ink">
          <Icon name="alert" />
          {t.fieldTooLong(FIELD_MAX_CHARS[fieldKey])}
        </p>
      )}
    </div>
  );
}

function ContradictionSpotlight({
  contradiction,
  index,
  resolved,
  onResolve,
}: {
  readonly contradiction: Contradiction;
  readonly index: number;
  readonly resolved: boolean;
  readonly onResolve: ReviewPanelProps['onResolve'];
}): React.JSX.Element {
  const t = useStrings();
  return (
    <div
      className={`rounded-2xl border-2 p-4 ${
        resolved ? 'border-teal-line bg-teal-wash' : 'border-amber-line bg-amber-wash'
      }`}
    >
      <p
        className={`flex items-center gap-2 font-bold ${
          resolved ? 'text-teal-deep' : 'text-amber-ink'
        }`}
      >
        <Icon name={resolved ? 'check' : 'alert'} />
        {resolved ? t.conflictResolved : t.conflictTitle}
      </p>
      <p className="mt-1">{contradiction.summary}</p>
      <ul className="mt-3 flex flex-col gap-2">
        {contradiction.options.map((option, optionIndex) => (
          <li
            key={`${optionIndex}-${option.value}`}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-paper p-3"
          >
            <span className="flex flex-col items-start gap-1">
              <span className="font-bold">{option.value}</span>
              <SourceTag source={option.source} />
            </span>
            <Button
              variant="secondary"
              ariaLabel={`${t.conflictUseThis}: ${option.value}`}
              onClick={() => onResolve(index, contradiction.field, option.value)}
            >
              {t.conflictUseThis}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One panel: what we understood (editable), what is missing, and where inputs disagree. */
export function ReviewPanel(props: ReviewPanelProps): React.JSX.Element {
  const t = useStrings();
  const { fields, missing, contradictions, resolved, outdated, busy } = props;
  const blocked = FIELD_KEYS.some((key) => tooLong(key, fields));

  return (
    <Card
      as="section"
      tone="ai"
      labelledBy="review-title"
      id="review"
      focusTarget
      className="flex flex-col gap-5"
    >
      <div>
        <h2 id="review-title" className="text-xl font-bold">
          {t.reviewTitle}
        </h2>
        <p className="text-ink-soft">{t.reviewLead}</p>
      </div>

      {contradictions.map((contradiction, index) => (
        <ContradictionSpotlight
          key={`${index}-${contradiction.summary}`}
          contradiction={contradiction}
          index={index}
          resolved={resolved.includes(index)}
          onResolve={props.onResolve}
        />
      ))}

      <div className="flex flex-col gap-4">
        {FIELD_KEYS.map((key) => (
          <FieldRow key={key} fieldKey={key} fields={fields} onEdit={props.onEdit} />
        ))}
      </div>

      {missing.length > 0 && (
        <div>
          <h3 className="font-bold">{t.missingTitle}</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {missing.map((item, index) => (
              <li
                key={`${index}-${item}`}
                className="rounded-pill border-2 border-dashed border-sand-deep px-3 py-1 text-base"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(outdated || props.reanalysisFailed) && (
        <div className="rounded-2xl border-2 border-ink bg-ivory p-4">
          <p className="font-bold">{t.outdatedTitle}</p>
          <p>{props.reanalysisFailed ? t.reanalyzeFailed : t.outdatedBody}</p>
          {blocked && <p className="mt-2 font-bold text-amber-ink">{t.shortenFirst}</p>}
          <Button className="mt-3" onClick={props.onReanalyze} disabled={busy || blocked}>
            {t.reanalyze}
          </Button>
        </div>
      )}
      <UnverifiedNote />
    </Card>
  );
}
