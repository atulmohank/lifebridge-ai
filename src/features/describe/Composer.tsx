import { useId, useRef, useState } from 'react';
import { LIMITS } from '../../../shared/limits';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import type { Strings } from '../../i18n/strings';
import { useStrings } from '../../i18n/useStrings';
import { hasInput, type Attachment, type Draft } from '../../lib/session';
import { useAttachments, type AttachmentProblem } from './useAttachments';
import { VoiceRecorder } from './VoiceRecorder';

export interface ComposerProps {
  readonly draft: Draft;
  readonly onText: (text: string) => void;
  readonly onImage: (image: Attachment | null) => void;
  readonly onAudio: (audio: Attachment | null) => void;
  readonly onHelpingOther: (value: boolean) => void;
  readonly onSubmit: () => void;
}

function problemText(
  problem: AttachmentProblem | null,
  kind: 'image' | 'audio',
  t: Strings,
): string | null {
  if (problem === null) return null;
  if (problem === 'size') return t.fileSizeProblem;
  if (problem === 'read') return t.fileReadProblem;
  return kind === 'image' ? t.imageTypeProblem : t.audioTypeProblem;
}

/** The single composer: words, a photo or screenshot, and/or a voice note. */
export function Composer(props: ComposerProps): React.JSX.Element {
  const { draft, onText, onImage, onAudio, onHelpingOther, onSubmit } = props;
  const t = useStrings();
  const textId = useId();
  const countId = useId();
  const photoId = useId();
  const hintId = useId();
  const photoRef = useRef<HTMLInputElement>(null);
  const [showNeedInput, setShowNeedInput] = useState(false);
  const { imageProblem, audioProblem, addImage, addAudio } = useAttachments({ onImage, onAudio });

  const submit = (): void => {
    if (!hasInput(draft)) {
      setShowNeedInput(true);
      return;
    }
    setShowNeedInput(false);
    onSubmit();
  };

  return (
    <Card className="flex flex-col gap-5">
      <div>
        <label htmlFor={textId} className="mb-2 block font-bold">
          {t.textLabel}
        </label>
        <textarea
          id={textId}
          value={draft.text}
          onChange={(event) => onText(event.target.value)}
          maxLength={LIMITS.maxTextChars}
          rows={5}
          placeholder={t.textPlaceholder}
          aria-describedby={countId}
          className="w-full resize-y rounded-2xl border-2 border-sand-deep bg-ivory p-4 text-lg leading-relaxed placeholder:text-ink-soft/70 focus:border-teal"
        />
        <p id={countId} className="mt-1 text-right text-sm text-ink-soft">
          {t.textCount(draft.text.length, LIMITS.maxTextChars)}
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <label
            htmlFor={photoId}
            className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-pill border-2 border-teal bg-paper px-5 font-bold text-teal hover:bg-teal-wash"
          >
            <Icon name="image" />
            {draft.image ? t.replacePhoto : t.addPhoto}
          </label>
          <input
            ref={photoRef}
            id={photoId}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void addImage(file);
              if (photoRef.current) photoRef.current.value = '';
            }}
          />
          {draft.image && (
            <div className="flex items-center gap-3">
              <img
                src={draft.image.previewUrl}
                alt={t.photoAlt}
                className="size-16 rounded-xl border-2 border-sand object-cover"
              />
              <Button variant="quiet" icon="trash" onClick={() => onImage(null)}>
                {t.removePhoto}
              </Button>
            </div>
          )}
        </div>
        {imageProblem && (
          <p className="font-bold text-coral-ink">{problemText(imageProblem, 'image', t)}</p>
        )}
      </div>

      <VoiceRecorder
        audio={draft.audio}
        onBlob={(blob, name) => void addAudio(blob, name)}
        onDelete={() => onAudio(null)}
        problem={problemText(audioProblem, 'audio', t)}
      />

      <label className="flex min-h-12 cursor-pointer items-center gap-3 text-lg">
        <input
          type="checkbox"
          checked={draft.helpingOther}
          onChange={(event) => onHelpingOther(event.target.checked)}
          className="size-6 accent-teal"
        />
        {t.helpingOther}
      </label>

      <div className="flex flex-col gap-2 border-t border-sand pt-5">
        <Button
          size="lg"
          onClick={submit}
          ariaDescribedBy={hintId}
          className="w-full sm:w-auto sm:self-start"
        >
          {t.analyze}
        </Button>
        <p id={hintId} className="text-sm text-ink-soft">
          {t.analyzeHint}
        </p>
        {showNeedInput && !hasInput(draft) && (
          <p role="alert" className="font-bold text-coral-ink">
            {t.needInput}
          </p>
        )}
      </div>
    </Card>
  );
}
