import { appError, classifyError, type AppError, type ErrorCode } from '../shared/errors.js';
import { LIMITS, base64ByteLength } from '../shared/limits.js';
import { scrubPhoneNumbers } from '../shared/phoneScrub.js';
import { resolveResourceIds } from '../shared/resources.js';
import {
  AnalysisSchema,
  AnalyzeRequestSchema,
  type Analysis,
  type AnalyzeResponse,
  type ParsedAnalyzeRequest,
} from '../shared/schema.js';
import type { GenerateAnalysis } from './gemini.js';

export interface HandlerResult {
  readonly status: number;
  readonly body: AnalyzeResponse;
}

/** User-facing messages: plain, actionable, never echo internals. */
const MESSAGES: Readonly<Record<ErrorCode, string>> = {
  invalid_request: 'Add a few words, a photo or a voice note, then try again.',
  unsupported_media: 'Use a JPG, PNG or WebP photo, or a WebM, MP3 or M4A voice note.',
  payload_too_large: 'That file is too large. Use a shorter voice note or a smaller photo.',
  rate_limited: 'The assistant is busy right now. Try again in a moment.',
  timeout: 'The assistant took too long to answer. Try again.',
  model_unavailable: 'The assistant is unavailable right now. Try again shortly.',
  bad_model_output: 'The assistant returned an unclear answer. Try again.',
  server_misconfigured: 'The assistant is not available on this site right now.',
  network: 'Could not reach the assistant. Check your connection and try again.',
  unknown: 'Something went wrong. Try again.',
};

export function errorResult(error: AppError): HandlerResult {
  return {
    status: error.httpStatus,
    body: {
      ok: false,
      error: { code: error.code, retryable: error.retryable, message: MESSAGES[error.code] },
    },
  };
}

function mediaError(request: ParsedAnalyzeRequest): AppError | null {
  if (request.image && base64ByteLength(request.image.data) > LIMITS.maxImageBytes) {
    return appError('payload_too_large');
  }
  if (request.audio && base64ByteLength(request.audio.data) > LIMITS.maxAudioBytes) {
    return appError('payload_too_large');
  }
  return null;
}

function isMediaTypeIssue(path: readonly PropertyKey[]): boolean {
  return path.includes('mimeType');
}

const scrubBilingual = (b: Analysis['callScript']): Analysis['callScript'] => ({
  en: scrubPhoneNumbers(b.en),
  hi: scrubPhoneNumbers(b.hi),
});

/** Safety pass: verified resource ids only, and no unverified numbers anywhere in prose. */
export function sanitizeAnalysis(analysis: Analysis): Analysis {
  return {
    ...analysis,
    urgencyReason: scrubPhoneNumbers(analysis.urgencyReason),
    warnings: analysis.warnings.map(scrubPhoneNumbers),
    steps: analysis.steps.map((step) => ({ ...step, text: scrubPhoneNumbers(step.text) })),
    resourceIds: resolveResourceIds(analysis.resourceIds),
    callScript: scrubBilingual(analysis.callScript),
    report: scrubBilingual(analysis.report),
    heard: analysis.heard === null ? null : scrubPhoneNumbers(analysis.heard),
  };
}

function parseModelOutput(raw: string): Analysis | null {
  try {
    const parsed = AnalysisSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Validates the request, calls the model once, validates and sanitises the answer.
 * Pure apart from the injected generator, so it is unit-testable without the network.
 */
export async function handleAnalyze(
  body: unknown,
  generate: GenerateAnalysis,
): Promise<HandlerResult> {
  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    const mediaIssue = parsed.error.issues.some((issue) => isMediaTypeIssue(issue.path));
    return errorResult(appError(mediaIssue ? 'unsupported_media' : 'invalid_request'));
  }

  const tooLarge = mediaError(parsed.data);
  if (tooLarge) return errorResult(tooLarge);

  let raw: string;
  try {
    raw = await generate(parsed.data);
  } catch (error) {
    return errorResult(classifyError(error));
  }

  const analysis = parseModelOutput(raw);
  if (!analysis) return errorResult(appError('bad_model_output'));

  return { status: 200, body: { ok: true, analysis: sanitizeAnalysis(analysis) } };
}
