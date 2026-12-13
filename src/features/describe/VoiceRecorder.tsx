import { useCallback, useId, useRef } from 'react';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import type { Strings } from '../../i18n/strings';
import { useStrings } from '../../i18n/useStrings';
import type { Attachment } from '../../lib/session';
import { AUDIO_ACCEPT } from '../../lib/validation';
import { formatDuration, useVoiceRecorder, type RecorderState } from '../../lib/useVoiceRecorder';
import { LIMITS } from '../../../shared/limits';

interface VoiceRecorderProps {
  readonly audio: Attachment | null;
  readonly onBlob: (blob: Blob, fileName?: string) => void;
  readonly onDelete: () => void;
  readonly problem: string | null;
}

function statusText(state: RecorderState, hasAudio: boolean, t: Strings): string {
  switch (state.status) {
    case 'requesting':
      return t.voiceRequesting;
    case 'recording':
      return t.voiceRecording;
    case 'error':
      return t.voiceFailed;
    case 'idle':
      return hasAudio ? t.voiceRecorded : t.voiceIdle;
  }
}

/** Tap to start, tap to stop, play back, delete. Falls back to file upload if the mic fails. */
export function VoiceRecorder({
  audio,
  onBlob,
  onDelete,
  problem,
}: VoiceRecorderProps): React.JSX.Element {
  const t = useStrings();
  const problemId = useId();
  const statusId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const handleRecorded = useCallback((blob: Blob) => onBlob(blob), [onBlob]);
  const { state, start, stop } = useVoiceRecorder(handleRecorded);
  const recording = state.status === 'recording';

  return (
    <div className="rounded-card border-2 border-sand bg-ivory p-4">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={recording ? stop : () => void start()}
          aria-describedby={statusId}
          className={`inline-flex min-h-14 items-center gap-2 rounded-pill px-5 text-lg font-bold ${
            recording ? 'bg-coral-ink text-paper' : 'border-2 border-teal bg-paper text-teal'
          }`}
        >
          <Icon name={recording ? 'stop' : 'mic'} />
          {recording ? t.voiceStop : t.voiceStart}
        </button>
        <div className="flex items-center gap-2 text-base text-ink-soft">
          {recording && (
            <span aria-hidden="true" className="animate-breathe size-3 rounded-full bg-coral" />
          )}
          {/* Announces start, stop and errors only; the ticking timer sits outside it. */}
          <p id={statusId} role="status">
            {statusText(state, audio !== null, t)}
          </p>
          {state.status === 'recording' && (
            <span className="font-bold tabular-nums">{formatDuration(state.seconds)}</span>
          )}
        </div>
      </div>
      <p className="mt-2 text-sm text-ink-soft">{t.voiceLimit(LIMITS.maxAudioSeconds)}</p>

      {audio && !recording && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {/* eslint-disable-next-line jsx-a11y/media-has-caption -- the person's own recording */}
          <audio
            controls
            src={audio.previewUrl}
            aria-label={t.voicePlayback}
            className="max-w-full"
          />
          <Button variant="quiet" icon="trash" onClick={onDelete}>
            {t.voiceDelete}
          </Button>
        </div>
      )}

      {/* Upload is always offered: for people without a microphone or with a saved note.
          A real button opens the picker, so it shows the focus ring and works with Enter/Space;
          the file input itself is not a tab stop. */}
      <div className="mt-3">
        {problem && (
          <p id={problemId} role="alert" className="mb-2 font-bold text-coral-ink">
            {problem}
          </p>
        )}
        <Button
          variant="quiet"
          icon="upload"
          onClick={() => fileRef.current?.click()}
          ariaDescribedBy={problem ? problemId : undefined}
        >
          {t.voiceUpload}
        </Button>
        <input
          ref={fileRef}
          type="file"
          tabIndex={-1}
          accept={AUDIO_ACCEPT}
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onBlob(file, file.name);
            if (fileRef.current) fileRef.current.value = '';
          }}
        />
      </div>
    </div>
  );
}
