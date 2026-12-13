/** Upload and request limits shared by the client composer and the API. */
export const LIMITS = {
  maxTextChars: 4000,
  maxImageBytes: 1_500_000,
  maxAudioBytes: 1_500_000,
  maxAudioSeconds: 90,
  imageMaxEdgePx: 1280,
  imageJpegQuality: 0.82,
  requestTimeoutMs: 12_000,
  retryDelayMs: 400,
  clientTimeoutMs: 32_000,
  /** The model is asked for at most this many steps… */
  stepsTarget: 6,
  /** …and answers with up to this many are still accepted, so a slightly long plan is kept. */
  stepsMax: 8,
} as const;

/**
 * Longest value, in characters after trimming, for each fact the person can confirm. The
 * editor flags longer values, a longer contradiction option is flagged for editing, and the
 * API rejects longer corrections. Nothing is ever cut short silently.
 */
export const FIELD_MAX_CHARS = {
  location: 200,
  affected: 200,
  incident: 400,
  peopleCount: 40,
} as const;

/** True when a value is too long to be sent as a correction for that field. */
export function fieldTooLong(key: keyof typeof FIELD_MAX_CHARS, value: string): boolean {
  return value.trim().length > FIELD_MAX_CHARS[key];
}

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const AUDIO_TYPES = ['audio/webm', 'audio/mpeg', 'audio/mp4', 'audio/x-m4a'] as const;

/** Strips MIME parameters such as `;codecs=opus` and lower-cases the type. */
export function baseMimeType(mimeType: string): string {
  return (mimeType.split(';')[0] ?? '').trim().toLowerCase();
}

/** Decoded size in bytes of a base64 payload, without decoding it. */
export function base64ByteLength(data: string): number {
  const padding = [...data.slice(-2)].filter((char) => char === '=').length;
  return Math.floor((data.length * 3) / 4) - padding;
}
