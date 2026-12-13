import {
  ERROR_MESSAGES_EN,
  appError,
  classifyError,
  type AppError,
  type ErrorCode,
} from '../shared/errors.js';
import { LIMITS, base64ByteLength } from '../shared/limits.js';
import { scrubPhoneNumbers } from '../shared/phoneScrub.js';
import { resolveResourceIds } from '../shared/resources.js';
import { UNKNOWN_PLACE, normaliseText, replaceTerms, staleLocation } from '../shared/text.js';
import {
  AnalysisSchema,
  AnalyzeRequestSchema,
  FIELD_KEYS,
  type Analysis,
  type AnalyzeResponse,
  type Corrections,
  type ParsedAnalyzeRequest,
  type Resolution,
  type UiLanguage,
} from '../shared/schema.js';
import type { GenerateAnalysis } from './gemini.js';

export interface HandlerResult {
  readonly status: number;
  readonly body: AnalyzeResponse;
}

export function errorResult(error: AppError): HandlerResult {
  return {
    status: error.httpStatus,
    body: {
      ok: false,
      error: {
        code: error.code,
        retryable: error.retryable,
        message: ERROR_MESSAGES_EN[error.code],
      },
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

const scrubNullable = (text: string | null): string | null =>
  text === null ? null : scrubPhoneNumbers(text);

type Field = Analysis['fields']['location'];

const scrubField = (field: Field): Field => ({ ...field, value: scrubNullable(field.value) });

function scrubFields(fields: Analysis['fields']): Analysis['fields'] {
  return {
    location: scrubField(fields.location),
    affected: scrubField(fields.affected),
    incident: scrubField(fields.incident),
    peopleCount: scrubField(fields.peopleCount),
  };
}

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
    fields: scrubFields(analysis.fields),
    generalArea: scrubNullable(analysis.generalArea),
    missingDetails: analysis.missingDetails.map(scrubPhoneNumbers),
    contradictions: analysis.contradictions.map((c) => ({
      ...c,
      summary: scrubPhoneNumbers(c.summary),
      options: c.options.map((o) => ({ ...o, value: scrubPhoneNumbers(o.value) })),
    })),
    identifyingNames: analysis.identifyingNames.map(scrubPhoneNumbers),
  };
}

/**
 * When the person corrected or cleared the location, the model's own location is out of date:
 * every prose field that repeats it gets the corrected value instead (or "not known"), and the
 * coarse area derived from it is dropped, so a privacy-filtered report cannot fall back to it.
 */
function withCorrectedLocation(
  analysis: Analysis,
  modelLocation: string | null,
  language: UiLanguage,
): Analysis {
  const current = analysis.fields.location.value;
  const stale = staleLocation(modelLocation, current);
  const terms = stale ? [stale] : [];
  const fix =
    (lang: UiLanguage) =>
    (text: string): string =>
      replaceTerms(text, terms, current ?? UNKNOWN_PLACE[lang]);
  const ui = fix(language);
  return {
    ...analysis,
    generalArea: null,
    urgencyReason: ui(analysis.urgencyReason),
    warnings: analysis.warnings.map(ui),
    steps: analysis.steps.map((step) => ({ ...step, text: ui(step.text) })),
    missingDetails: analysis.missingDetails.map(ui),
    callScript: { en: fix('en')(analysis.callScript.en), hi: fix('hi')(analysis.callScript.hi) },
    report: { en: fix('en')(analysis.report.en), hi: fix('hi')(analysis.report.hi) },
  };
}

/**
 * Facts the person confirmed always win, whatever the model says: their values replace the
 * model's fields (an empty value means they cleared it: "unknown"), contradictions about
 * those fields (or "other" ones the person settled) are dropped as resolved, and a corrected location replaces the old one in prose.
 */
export function applyCorrections(
  analysis: Analysis,
  corrections: Corrections = {},
  language: UiLanguage = 'en',
  resolutions: readonly Resolution[] = [],
): Analysis {
  const confirmed = FIELD_KEYS.filter((key) => corrections[key] !== undefined);
  const settled = new Set(resolutions.map((r) => normaliseText(r.conflict)));
  if (confirmed.length === 0 && settled.size === 0) return analysis;
  const fields = { ...analysis.fields };
  for (const key of confirmed) {
    fields[key] = { value: (corrections[key] ?? '').trim() || null, source: 'user' };
  }
  const contradictions = analysis.contradictions.filter((c) =>
    c.field === 'other' ? !settled.has(normaliseText(c.summary)) : !confirmed.includes(c.field),
  );
  const next = { ...analysis, fields, contradictions };
  return corrections.location === undefined
    ? next
    : withCorrectedLocation(next, analysis.fields.location.value, language);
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

/**
 * Errors worth one immediate server-side retry. Not rate limits (would make it worse), not
 * timeouts (a second 12 s wait would blow the time budget) and not blocked answers.
 */
const AUTO_RETRY: ReadonlySet<ErrorCode> = new Set([
  'model_unavailable',
  'bad_model_output',
  'network',
  'unknown',
]);

/** One call, plus a single retry for transient failures (503, malformed output). */
async function generateWithRetry(
  request: ParsedAnalyzeRequest,
  generate: GenerateAnalysis,
  retryDelayMs: number,
): Promise<Attempt> {
  const first = await attempt(request, generate);
  if (first.ok || !AUTO_RETRY.has(first.error.code)) return first;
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

  const analysis = applyCorrections(
    sanitizeAnalysis(result.analysis),
    parsed.data.corrections,
    parsed.data.language,
    parsed.data.resolutions,
  );
  return { status: 200, body: { ok: true, analysis } };
}
