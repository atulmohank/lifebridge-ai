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
} as const;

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
