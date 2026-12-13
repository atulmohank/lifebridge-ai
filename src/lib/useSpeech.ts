import { useCallback, useEffect, useState } from 'react';
import type { UiLanguage } from '../../shared/schema';

const VOICE_LANG: Readonly<Record<UiLanguage, string>> = { en: 'en-IN', hi: 'hi-IN' };

/** Reads text aloud with the browser's built-in speech synthesis, when available. */
export function useSpeech(language: UiLanguage): {
  supported: boolean;
  speaking: boolean;
  speak: (lines: readonly string[]) => void;
  stop: () => void;
} {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [speaking, setSpeaking] = useState(false);

  const stop = useCallback((): void => {
    if (supported) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported]);

  const speak = useCallback(
    (lines: readonly string[]): void => {
      if (!supported) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(lines.join('. '));
      utterance.lang = VOICE_LANG[language];
      utterance.rate = 0.95;
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
    },
    [language, supported],
  );

  useEffect(() => stop, [stop]);

  return { supported, speaking, speak, stop };
}
