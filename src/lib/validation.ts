import { AUDIO_TYPES, IMAGE_TYPES, LIMITS, baseMimeType } from '../../shared/limits';

export type FileCheck =
  { readonly ok: true } | { readonly ok: false; readonly reason: FileProblem };
export type FileProblem = 'type' | 'size';

const AUDIO_EXTENSIONS: Readonly<Record<string, (typeof AUDIO_TYPES)[number]>> = {
  webm: 'audio/webm',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
};

/** The file picker's accept list: every allowed audio type plus extension fallbacks. */
export const AUDIO_ACCEPT = [
  ...AUDIO_TYPES,
  ...Object.keys(AUDIO_EXTENSIONS).map((extension) => `.${extension}`),
].join(',');

/** Some browsers report m4a as audio/x-m4a or leave the type empty; fall back to the extension. */
export function audioMimeType(file: { name: string; type: string }): string {
  const base = baseMimeType(file.type);
  if (AUDIO_TYPES.some((t) => t === base)) return base === 'audio/x-m4a' ? 'audio/mp4' : base;
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  return AUDIO_EXTENSIONS[extension] ?? base;
}

export function checkImageFile(file: { type: string }): FileCheck {
  const base = baseMimeType(file.type);
  return IMAGE_TYPES.some((t) => t === base) ? { ok: true } : { ok: false, reason: 'type' };
}

export function checkAudio(mimeType: string, sizeBytes: number): FileCheck {
  if (!AUDIO_TYPES.some((t) => t === baseMimeType(mimeType))) return { ok: false, reason: 'type' };
  if (sizeBytes > LIMITS.maxAudioBytes) return { ok: false, reason: 'size' };
  return { ok: true };
}

export function checkEncodedImage(sizeBytes: number): FileCheck {
  return sizeBytes > LIMITS.maxImageBytes ? { ok: false, reason: 'size' } : { ok: true };
}
