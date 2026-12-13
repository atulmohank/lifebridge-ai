import { useCallback, useState } from 'react';
import { downscaleImage, toAttachment } from '../../lib/media';
import type { Attachment } from '../../lib/session';
import {
  audioMimeType,
  checkAudio,
  checkEncodedImage,
  checkImageFile,
  type FileProblem,
} from '../../lib/validation';

export type AttachmentProblem = FileProblem | 'read';

interface Handlers {
  readonly onImage: (image: Attachment) => void;
  readonly onAudio: (audio: Attachment) => void;
}

/** Validates, downscales and encodes files before they reach the session state. */
export function useAttachments({ onImage, onAudio }: Handlers): {
  imageProblem: AttachmentProblem | null;
  audioProblem: AttachmentProblem | null;
  addImage: (file: File) => Promise<void>;
  addAudio: (blob: Blob, fileName?: string) => Promise<void>;
} {
  const [imageProblem, setImageProblem] = useState<AttachmentProblem | null>(null);
  const [audioProblem, setAudioProblem] = useState<AttachmentProblem | null>(null);

  const addImage = useCallback(
    async (file: File): Promise<void> => {
      const typeCheck = checkImageFile(file);
      if (!typeCheck.ok) return setImageProblem(typeCheck.reason);
      try {
        const scaled = await downscaleImage(file);
        const sizeCheck = checkEncodedImage(scaled.size);
        if (!sizeCheck.ok) return setImageProblem(sizeCheck.reason);
        setImageProblem(null);
        onImage(await toAttachment(scaled, 'image/jpeg'));
      } catch {
        setImageProblem('read');
      }
      return undefined;
    },
    [onImage],
  );

  const addAudio = useCallback(
    async (blob: Blob, fileName = 'voice-note.webm'): Promise<void> => {
      const mimeType = audioMimeType({ name: fileName, type: blob.type });
      const check = checkAudio(mimeType, blob.size);
      if (!check.ok) return setAudioProblem(check.reason);
      try {
        setAudioProblem(null);
        onAudio(await toAttachment(blob, mimeType));
      } catch {
        setAudioProblem('read');
      }
      return undefined;
    },
    [onAudio],
  );

  return { imageProblem, audioProblem, addImage, addAudio };
}
