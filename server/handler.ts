import { appError, classifyError, type AppError, type ErrorCode } from '../shared/errors.js';
import { LIMITS, base64ByteLength } from '../shared/limits.js';
import { scrubPhoneNumbers } from '../shared/phoneScrub.js';
import { resolveResourceIds } from '../shared/resources.js';
import {
  AnalysisSchema,
  AnalyzeRequestSchema,
  FIELD_KEYS,
  type Analysis,
  type AnalyzeResponse,
  type Corrections,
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

/**
 * Facts the person confirmed always win, whatever the model says: their values replace the
 * model's fields, and contradictions about those fields are dropped as resolved.
 */
export function applyCorrections(analysis: Analysis, corrections: Corrections = {}): Analysis {
  const confirmed = FIELD_KEYS.filter((key) => (corrections[key] ?? '').trim() !== '');
  if (confirmed.length === 0) return analysis;
  const fields = { ...analysis.fields };
  for (const key of confirmed) {
    fields[key] = { value: (corrections[key] ?? '').trim(), source: 'user' };
  }
  const contradictions = analysis.contradictions.filter(
    (c) => c.field === 'other' || !confirmed.includes(c.field),
  );
  return { ...analysis, fields, contradictions };
}

type Attempt =
  | { readonly ok: true; readonly analysis: Analysis }
  | { readonly ok: false; readonly error: AppError };

async function attempt(
  request: ParsedAnalyzeRequest,
  generate: GenerateAnalysis,
): Promise<Attempt> {
  try {
    const analysis = parseModelOutput(await generate(request));
    return analysis ? { ok: true, analysis } : { ok: false, error: appError('bad_model_output') };
  } catch (error) {
    return { ok: false, error: classifyError(error) };
  }
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** One call, plus a single retry for transient failures (503, timeouts, malformed output). */
async function generateWithRetry(
  request: ParsedAnalyzeRequest,
  generate: GenerateAnalysis,
  retryDelayMs: number,
): Promise<Attempt> {
  const first = await attempt(request, generate);
  if (first.ok || !first.error.retryable || first.error.code === 'rate_limited') return first;
  await wait(retryDelayMs);
  return attempt(request, generate);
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
  retryDelayMs: number = LIMITS.retryDelayMs,
): Promise<HandlerResult> {
  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    const mediaIssue = parsed.error.issues.some((issue) => isMediaTypeIssue(issue.path));
    return errorResult(appError(mediaIssue ? 'unsupported_media' : 'invalid_request'));
  }

  const tooLarge = mediaError(parsed.data);
  if (tooLarge) return errorResult(tooLarge);

  const result = await generateWithRetry(parsed.data, generate, retryDelayMs);
  if (!result.ok) return errorResult(result.error);

  const analysis = applyCorrections(sanitizeAnalysis(result.analysis), parsed.data.corrections);
  return { status: 200, body: { ok: true, analysis } };
}
