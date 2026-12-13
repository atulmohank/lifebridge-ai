import { useCallback, useEffect, useRef, useState } from 'react';
import { LIMITS } from '../../shared/limits';

export type RecorderState =
  | { readonly status: 'idle' }
  | { readonly status: 'requesting' }
  | { readonly status: 'recording'; readonly seconds: number }
  | { readonly status: 'error' };

const PREFERRED_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'] as const;

function pickMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  return PREFERRED_TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
}

function recorderSupported(): boolean {
  return typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
}

/**
 * Tap-to-start / tap-to-stop voice recording. Stops itself at the duration limit.
 * `onRecorded` receives the finished blob; the microphone is released immediately after.
 */
export function useVoiceRecorder(onRecorded: (blob: Blob) => void): {
  state: RecorderState;
  start: () => Promise<void>;
  stop: () => void;
} {
  const [state, setState] = useState<RecorderState>({ status: 'idle' });
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback((): void => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  const stop = useCallback((): void => {
    clearTimer();
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }, [clearTimer]);

  const start = useCallback(async (): Promise<void> => {
    if (!recorderSupported()) {
      setState({ status: 'error' });
      return;
    }
    setState({ status: 'requesting' });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => chunks.push(event.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        setState({ status: 'idle' });
        onRecorded(new Blob(chunks, { type: recorder.mimeType || mimeType }));
      };
      recorderRef.current = recorder;
      recorder.start();
      const startedAt = Date.now();
      setState({ status: 'recording', seconds: 0 });
      timerRef.current = window.setInterval(() => {
        const seconds = Math.floor((Date.now() - startedAt) / 1000);
        if (seconds >= LIMITS.maxAudioSeconds) stop();
        else setState({ status: 'recording', seconds });
      }, 250);
    } catch {
      setState({ status: 'error' });
    }
  }, [onRecorded, stop]);

  useEffect(() => stop, [stop]);

  return { state, start, stop };
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
