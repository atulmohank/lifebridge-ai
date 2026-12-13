import { LIMITS } from '../../shared/limits';
import type { Attachment } from './session';

/** Browser-only helpers for reading, downscaling and encoding attachments. */

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      resolve(result.slice(result.indexOf(',') + 1));
    };
    reader.onerror = () => reject(reader.error ?? new Error('read failed'));
    reader.readAsDataURL(blob);
  });
}

export function scaledSize(width: number, height: number, maxEdge: number): [number, number] {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return [Math.round(width * scale), Math.round(height * scale)];
}

/** Re-encodes an image as JPEG with its longest edge capped, which also strips EXIF/GPS data. */
export async function downscaleImage(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const [width, height] = scaledSize(bitmap.width, bitmap.height, LIMITS.imageMaxEdgePx);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Encoding failed'))),
      'image/jpeg',
      LIMITS.imageJpegQuality,
    );
  });
}

export async function toAttachment(blob: Blob, mimeType = blob.type): Promise<Attachment> {
  return {
    mimeType,
    data: await blobToBase64(blob),
    previewUrl: URL.createObjectURL(blob),
    sizeBytes: blob.size,
  };
}
