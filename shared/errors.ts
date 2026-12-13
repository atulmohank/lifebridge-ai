/** Error classification shared by the API and the client. One module, one vocabulary. */

export const ERROR_CODES = [
  'invalid_request',
  'unsupported_media',
  'payload_too_large',
  'rate_limited',
  'timeout',
  'model_unavailable',
  'bad_model_output',
  'server_misconfigured',
  'network',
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
  server_misconfigured: { code: 'server_misconfigured', retryable: false, httpStatus: 500 },
  network: { code: 'network', retryable: true, httpStatus: 0 },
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

/** Maps any thrown value (SDK error, AbortError, TypeError from fetch) to a typed AppError. */
export function classifyError(error: unknown): AppError {
  const name = nameOf(error);
  if (name === 'AbortError' || name === 'TimeoutError') return appError('timeout');
  const status = statusOf(error);
  if (status !== undefined) return appError(codeForStatus(status));
  if (error instanceof TypeError) return appError('network');
  if (error instanceof SyntaxError) return appError('bad_model_output');
  return appError('unknown');
}
