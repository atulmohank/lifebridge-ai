import { appError, classifyError } from '../../shared/errors';
import { LIMITS } from '../../shared/limits';
import {
  AnalyzeResponseSchema,
  type AnalyzeRequest,
  type AnalyzeResponse,
} from '../../shared/schema';

const FALLBACK_MESSAGE = 'Could not reach the assistant. Check your connection and try again.';

function failure(code: 'network' | 'timeout' | 'bad_model_output' | 'unknown'): AnalyzeResponse {
  const error = appError(code);
  return {
    ok: false,
    error: { code: error.code, retryable: error.retryable, message: FALLBACK_MESSAGE },
  };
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
): Promise<AnalyzeResponse> {
  let response: Response;
  try {
    response = await fetcher('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(LIMITS.clientTimeoutMs),
    });
  } catch (error) {
    return failure(timeoutCode(error));
  }

  try {
    const parsed = AnalyzeResponseSchema.safeParse(await response.json());
    return parsed.success ? parsed.data : failure('bad_model_output');
  } catch {
    return failure('bad_model_output');
  }
}
