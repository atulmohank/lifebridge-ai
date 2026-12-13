import { describe, expect, it } from 'vitest';
import { appError, classifyError } from '../../shared/errors';
import { base64ByteLength, baseMimeType } from '../../shared/limits';

class HttpError extends Error {
  readonly status: number;
  constructor(status: number) {
    super('http');
    this.status = status;
  }
}
const withStatus = (status: number) => new HttpError(status);

describe('classifyError', () => {
  it.each([
    [429, 'rate_limited', true],
    [503, 'model_unavailable', true],
    [504, 'timeout', true],
    [403, 'server_misconfigured', false],
    [404, 'server_misconfigured', false],
    [413, 'payload_too_large', false],
    [400, 'invalid_request', false],
  ])('maps HTTP %i to %s', (status, code, retryable) => {
    expect(classifyError(withStatus(status))).toMatchObject({ code, retryable });
  });

  it('recognises timeouts, network and parse failures', () => {
    expect(classifyError(new DOMException('t', 'TimeoutError')).code).toBe('timeout');
    expect(classifyError(new DOMException('a', 'AbortError')).code).toBe('timeout');
    expect(classifyError(new TypeError('fetch failed')).code).toBe('network');
    expect(classifyError(new SyntaxError('bad json')).code).toBe('bad_model_output');
    expect(classifyError('weird').code).toBe('unknown');
  });

  it('exposes stable status codes', () => {
    expect(appError('payload_too_large').httpStatus).toBe(413);
  });
});

describe('limits helpers', () => {
  it('normalises MIME types', () => {
    expect(baseMimeType('Audio/WebM;codecs=opus')).toBe('audio/webm');
  });

  it('computes decoded base64 size', () => {
    expect(base64ByteLength(btoa('abc'))).toBe(3);
    expect(base64ByteLength(btoa('ab'))).toBe(2);
    expect(base64ByteLength(btoa('a'))).toBe(1);
  });
});
