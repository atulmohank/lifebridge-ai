import { describe, expect, it, vi } from 'vitest';
import { requestAnalysis } from '../../src/lib/api';
import { scaledSize } from '../../src/lib/media';
import {
  audioMimeType,
  checkAudio,
  checkEncodedImage,
  checkImageFile,
} from '../../src/lib/validation';
import { formatDuration } from '../../src/lib/useVoiceRecorder';
import { makeAnalysis } from '../fixtures';

const respond = (body: unknown) =>
  vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(body)));

describe('requestAnalysis', () => {
  it('returns validated success', async () => {
    const result = await requestAnalysis(
      { text: 'x' },
      respond({ ok: true, analysis: makeAnalysis() }),
    );
    expect(result.ok).toBe(true);
  });

  it("maps the platform's non-JSON error pages by status", async () => {
    const page = (status: number) =>
      vi.fn<typeof fetch>().mockResolvedValue(new Response('Request Entity Too Large', { status }));
    const code = async (status: number) => {
      const result = await requestAnalysis({ text: 'x' }, page(status));
      return result.ok ? null : result.error.code;
    };
    expect(await code(413)).toBe('payload_too_large');
    expect(await code(429)).toBe('rate_limited');
    expect(await code(502)).toBe('model_unavailable');
    expect(await code(504)).toBe('timeout');
    expect(await code(200)).toBe('bad_model_output');
  });

  it('stops the request when cancelled', async () => {
    const controller = new AbortController();
    const hanging = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        }),
    );
    const pending = requestAnalysis({ text: 'x' }, hanging, controller.signal);
    controller.abort();
    expect(await pending).toMatchObject({ ok: false, error: { code: 'timeout' } });
  });

  it('turns malformed responses into a typed error', async () => {
    const result = await requestAnalysis({ text: 'x' }, respond({ ok: true, analysis: {} }));
    expect(result).toMatchObject({ ok: false, error: { code: 'bad_model_output' } });
    const html = vi.fn<typeof fetch>().mockResolvedValue(new Response('<html>'));
    expect((await requestAnalysis({ text: 'x' }, html)).ok).toBe(false);
  });

  it('turns network failures into a retryable error', async () => {
    const offline = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('offline'));
    const result = await requestAnalysis({ text: 'x' }, offline);
    expect(result).toMatchObject({ ok: false, error: { code: 'network', retryable: true } });
    const weird = vi.fn<typeof fetch>().mockRejectedValue('??');
    expect(await requestAnalysis({ text: 'x' }, weird)).toMatchObject({
      error: { code: 'unknown' },
    });
  });

  it('passes server errors through', async () => {
    const error = { code: 'rate_limited', retryable: true, message: 'busy' };
    expect(await requestAnalysis({ text: 'x' }, respond({ ok: false, error }))).toEqual({
      ok: false,
      error,
    });
  });
});

describe('file checks', () => {
  it('accepts only supported image types', () => {
    expect(checkImageFile({ type: 'image/png' }).ok).toBe(true);
    expect(checkImageFile({ type: 'image/gif' })).toEqual({ ok: false, reason: 'type' });
    expect(checkEncodedImage(10).ok).toBe(true);
    expect(checkEncodedImage(10_000_000)).toEqual({ ok: false, reason: 'size' });
  });

  it('normalises audio types by MIME or extension', () => {
    expect(audioMimeType({ name: 'a.webm', type: 'audio/webm;codecs=opus' })).toBe('audio/webm');
    expect(audioMimeType({ name: 'a.m4a', type: 'audio/x-m4a' })).toBe('audio/mp4');
    expect(audioMimeType({ name: 'a.mp3', type: '' })).toBe('audio/mpeg');
    expect(audioMimeType({ name: 'a.wav', type: 'audio/wav' })).toBe('audio/wav');
  });

  it('enforces audio type and size', () => {
    expect(checkAudio('audio/mpeg', 100).ok).toBe(true);
    expect(checkAudio('audio/wav', 100)).toEqual({ ok: false, reason: 'type' });
    expect(checkAudio('audio/webm', 10_000_000)).toEqual({ ok: false, reason: 'size' });
  });
});

describe('small helpers', () => {
  it('scales images to the longest edge', () => {
    expect(scaledSize(4000, 2000, 1280)).toEqual([1280, 640]);
    expect(scaledSize(800, 600, 1280)).toEqual([800, 600]);
  });

  it('formats durations', () => {
    expect(formatDuration(5)).toBe('0:05');
    expect(formatDuration(75)).toBe('1:15');
  });
});
