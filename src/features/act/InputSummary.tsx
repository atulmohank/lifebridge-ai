import { useStrings } from '../../i18n/useStrings';
import type { Draft } from '../../lib/session';

/** The person's original input, kept on screen (collapsed) while and after we work. */
export function InputSummary({
  draft,
  defaultOpen = false,
}: {
  readonly draft: Draft;
  readonly defaultOpen?: boolean;
}): React.JSX.Element {
  const t = useStrings();
  return (
    <details
      open={defaultOpen}
      className="group rounded-card border-2 border-sand bg-paper/60 px-5 py-3"
    >
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 font-bold">
        <span>{t.yourInput}</span>
        <span aria-hidden="true" className="text-teal transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="flex flex-col gap-3 pt-2 pb-2">
        {draft.text && <p className="whitespace-pre-wrap text-ink-soft">{draft.text}</p>}
        {draft.image && (
          <img
            src={draft.image.previewUrl}
            alt={t.photoAlt}
            className="max-h-48 w-auto self-start rounded-xl border-2 border-sand"
          />
        )}
        {draft.audio && (
          // eslint-disable-next-line jsx-a11y/media-has-caption -- the person's own recording
          <audio controls src={draft.audio.previewUrl} aria-label={t.voicePlayback} />
        )}
      </div>
    </details>
  );
}
