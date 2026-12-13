import { useCallback, useId, useRef } from 'react';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import type { Strings } from '../../i18n/strings';
import { useStrings } from '../../i18n/useStrings';
import type { Attachment } from '../../lib/session';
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
  const fileId = useId();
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

      {/* Upload is always offered: for people without a microphone or with a saved note. */}
      <div className="mt-3">
        {problem && <p className="mb-2 font-bold text-coral-ink">{problem}</p>}
        <label
          htmlFor={fileId}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-bold text-teal underline underline-offset-4"
        >
          <Icon name="upload" />
          {t.voiceUpload}
        </label>
        <input
          ref={fileRef}
          id={fileId}
          type="file"
          accept="audio/webm,audio/mpeg,audio/mp4,audio/x-m4a,.webm,.mp3,.m4a"
          className="sr-only"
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
