/** Error classification shared by the API and the client. One module, one vocabulary. */

export const ERROR_CODES = [
  'invalid_request',
  'unsupported_media',
  'payload_too_large',
  'rate_limited',
  'timeout',
  'model_unavailable',
  'bad_model_output',
  'model_blocked',
  'server_misconfigured',
  'network',
  'method_not_allowed',
  'forbidden',
  'unknown',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export interface AppError {
  readonly code: ErrorCode;
  readonly retryable: boolean;
  readonly httpStatus: number;
}

const ERROR_TABLE: Readonly<Record<ErrorCode, AppError>> = {
  invalid_request: { code: 'invalid_request', retryable: false, httpStatus: 400 },
  unsupported_media: { code: 'unsupported_media', retryable: false, httpStatus: 415 },
  payload_too_large: { code: 'payload_too_large', retryable: false, httpStatus: 413 },
  rate_limited: { code: 'rate_limited', retryable: true, httpStatus: 429 },
  timeout: { code: 'timeout', retryable: true, httpStatus: 504 },
  model_unavailable: { code: 'model_unavailable', retryable: true, httpStatus: 503 },
  bad_model_output: { code: 'bad_model_output', retryable: true, httpStatus: 502 },
  model_blocked: { code: 'model_blocked', retryable: false, httpStatus: 422 },
  server_misconfigured: { code: 'server_misconfigured', retryable: false, httpStatus: 500 },
  network: { code: 'network', retryable: true, httpStatus: 503 },
  method_not_allowed: { code: 'method_not_allowed', retryable: false, httpStatus: 405 },
  forbidden: { code: 'forbidden', retryable: false, httpStatus: 403 },
  unknown: { code: 'unknown', retryable: true, httpStatus: 500 },
};

export function appError(code: ErrorCode): AppError {
  return ERROR_TABLE[code];
}

function statusOf(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('status' in error)) return undefined;
  return typeof error.status === 'number' ? error.status : undefined;
}

/** Reads `name` from Errors and DOMExceptions alike (DOMException is not always an Error). */
function nameOf(error: unknown): string {
  if (typeof error !== 'object' || error === null || !('name' in error)) return '';
  return typeof error.name === 'string' ? error.name : '';
}

function codeForStatus(status: number): ErrorCode {
  if (status === 429) return 'rate_limited';
  if (status === 401 || status === 403) return 'server_misconfigured';
  if (status === 404) return 'server_misconfigured';
  if (status === 408 || status === 504) return 'timeout';
  if (status === 413) return 'payload_too_large';
  if (status >= 500) return 'model_unavailable';
  return 'invalid_request';
}

/** Thrown when the model returns no text: a safety block or an empty candidate. */
export const BLOCKED_RESPONSE = 'BlockedResponseError';

/** Maps any thrown value (SDK error, AbortError, TypeError from fetch) to a typed AppError. */
export function classifyError(error: unknown): AppError {
  const name = nameOf(error);
  if (name === BLOCKED_RESPONSE) return appError('model_blocked');
  if (name === 'AbortError' || name === 'TimeoutError') return appError('timeout');
  const status = statusOf(error);
  if (status !== undefined) return appError(codeForStatus(status));
  if (error instanceof TypeError) return appError('network');
  if (error instanceof SyntaxError) return appError('bad_model_output');
  return appError('unknown');
}

/** Plain English messages per code. The interface has a Hindi table alongside this one. */
export const ERROR_MESSAGES_EN: Readonly<Record<ErrorCode, string>> = {
  invalid_request: 'Add a few words, a photo or a voice note, then try again.',
  unsupported_media: 'Use a JPG, PNG or WebP photo, or a WebM, MP3 or M4A voice note.',
  payload_too_large: 'That file is too large. Use a shorter voice note or a smaller photo.',
  rate_limited: 'The assistant is busy right now. Try again in a moment.',
  timeout: 'The assistant took too long to answer. Try again.',
  model_unavailable: 'The assistant is unavailable right now. Try again shortly.',
  bad_model_output: 'The assistant returned an unclear answer. Try again.',
  model_blocked:
    'The assistant could not answer this. Rephrase it, or call 112 if anyone is in danger.',
  server_misconfigured: 'The assistant is not available on this site right now.',
  network: 'Could not reach the assistant. Check your connection and try again.',
  method_not_allowed: 'Something went wrong. Try again.',
  forbidden: 'Something went wrong. Reload the page and try again.',
  unknown: 'Something went wrong. Try again.',
};
