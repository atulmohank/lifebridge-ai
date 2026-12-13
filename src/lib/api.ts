import { appError, classifyError, type ErrorCode } from '../../shared/errors';
import { LIMITS } from '../../shared/limits';
import {
  AnalyzeResponseSchema,
  type AnalyzeRequest,
  type AnalyzeResponse,
} from '../../shared/schema';

/** The interface shows its own (bilingual) text per code; this is only a plain fallback. */
const FALLBACK_MESSAGE = 'Could not get an answer from the assistant.';

function failure(code: ErrorCode): AnalyzeResponse {
  const error = appError(code);
  return {
    ok: false,
    error: { code: error.code, retryable: error.retryable, message: FALLBACK_MESSAGE },
  };
}

/** For responses that are not our JSON (e.g. the platform's own 413 or 502 pages). */
function codeForHttpStatus(status: number): ErrorCode {
  if (status === 413) return 'payload_too_large';
  if (status === 429) return 'rate_limited';
  if (status === 504) return 'timeout';
  if (status >= 500) return 'model_unavailable';
  return 'bad_model_output';
}

function timeoutCode(error: unknown): 'timeout' | 'network' | 'unknown' {
  const code = classifyError(error).code;
  return code === 'timeout' || code === 'network' ? code : 'unknown';
}

/**
 * Posts to /api/analyze and validates whatever comes back. Never throws: every failure is
 * returned as a typed error response so the UI can always show the no-AI fallback.
 */
export async function requestAnalysis(
  request: AnalyzeRequest,
  fetcher: typeof fetch = fetch,
  cancel?: AbortSignal,
): Promise<AnalyzeResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LIMITS.clientTimeoutMs);
  const onCancel = (): void => controller.abort();
  cancel?.addEventListener('abort', onCancel, { once: true });
  let response: Response;
  try {
    response = await fetcher('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: controller.signal,
    });
  } catch (error) {
    return failure(timeoutCode(error));
  } finally {
    clearTimeout(timer);
    cancel?.removeEventListener('abort', onCancel);
  }

  try {
    const parsed = AnalyzeResponseSchema.safeParse(await response.json());
    return parsed.success ? parsed.data : failure(codeForHttpStatus(response.status));
  } catch {
    return failure(codeForHttpStatus(response.status));
  }
}
