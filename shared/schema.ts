import { z } from 'zod';
import { ERROR_CODES } from './errors.js';
import { AUDIO_TYPES, FIELD_MAX_CHARS, IMAGE_TYPES, LIMITS, baseMimeType } from './limits.js';

/* ----------------------------------------------------------------------------
 * Shared vocabulary
 * ------------------------------------------------------------------------- */

const URGENCY_LEVELS = ['critical', 'urgent', 'moderate', 'low'] as const;
export type Urgency = (typeof URGENCY_LEVELS)[number];

const SOURCES = ['text', 'image', 'audio', 'user'] as const;
export type Source = (typeof SOURCES)[number];

export const FIELD_KEYS = ['location', 'affected', 'incident', 'peopleCount'] as const;
export type FieldKey = (typeof FIELD_KEYS)[number];

const UI_LANGUAGES = ['en', 'hi'] as const;
export type UiLanguage = (typeof UI_LANGUAGES)[number];

const shortText = z.string().trim().min(1).max(400);
const longText = z.string().trim().min(1).max(1200);

/* ----------------------------------------------------------------------------
 * Request
 * ------------------------------------------------------------------------- */

const base64 = z.string().regex(/^[A-Za-z0-9+/]+={0,2}$/, 'Expected base64 data');

const ImagePartSchema = z.object({
  mimeType: z.string().transform(baseMimeType).pipe(z.enum(IMAGE_TYPES)),
  data: base64,
});

const AudioPartSchema = z.object({
  mimeType: z.string().transform(baseMimeType).pipe(z.enum(AUDIO_TYPES)),
  data: base64,
});

/** Facts the user typed or confirmed. They override anything the model inferred. */
const CorrectionsSchema = z
  .object({
    location: z.string().trim().max(FIELD_MAX_CHARS.location),
    affected: z.string().trim().max(FIELD_MAX_CHARS.affected),
    incident: z.string().trim().max(FIELD_MAX_CHARS.incident),
    peopleCount: z.string().trim().max(FIELD_MAX_CHARS.peopleCount),
  })
  .partial();
export type Corrections = z.infer<typeof CorrectionsSchema>;

/**
 * A choice the person made for a contradiction that is not about one field ("other").
 * The contradiction's summary identifies it; option text alone is not unique across conflicts.
 */
const ResolutionSchema = z.object({
  conflict: z.string().trim().min(1).max(400),
  choice: z.string().trim().min(1).max(400),
});
export type Resolution = z.infer<typeof ResolutionSchema>;

export const AnalyzeRequestSchema = z
  .object({
    text: z.string().max(LIMITS.maxTextChars).default(''),
    image: ImagePartSchema.optional(),
    audio: AudioPartSchema.optional(),
    language: z.enum(UI_LANGUAGES).default('en'),
    helpingOther: z.boolean().default(false),
    corrections: CorrectionsSchema.optional(),
    resolutions: z.array(ResolutionSchema).max(6).optional(),
  })
  .refine((r) => r.text.trim().length > 0 || r.image !== undefined || r.audio !== undefined, {
    message: 'Describe the situation in words, a photo, or a voice note.',
  });
export type AnalyzeRequest = z.input<typeof AnalyzeRequestSchema>;
export type ParsedAnalyzeRequest = z.output<typeof AnalyzeRequestSchema>;

/* ----------------------------------------------------------------------------
 * Model output (validated before anything reaches the user)
 * ------------------------------------------------------------------------- */

const FieldValueSchema = z.object({
  value: z.string().trim().max(400).nullable(),
  source: z.enum(SOURCES).nullable(),
});
export type FieldValue = z.infer<typeof FieldValueSchema>;

const StepSchema = z.object({
  text: shortText,
  source: z.enum(SOURCES).nullable(),
});
export type Step = z.infer<typeof StepSchema>;

const ContradictionSchema = z.object({
  field: z.enum([...FIELD_KEYS, 'other']),
  summary: shortText,
  options: z
    .array(z.object({ value: shortText, source: z.enum(SOURCES) }))
    .min(2)
    .max(4),
});
export type Contradiction = z.infer<typeof ContradictionSchema>;

const BilingualSchema = z.object({ en: longText, hi: longText });

export const AnalysisSchema = z.object({
  urgency: z.enum(URGENCY_LEVELS),
  urgencyReason: shortText,
  warnings: z.array(shortText).max(3),
  steps: z.array(StepSchema).min(1).max(LIMITS.stepsMax),
  fields: z.object({
    location: FieldValueSchema,
    affected: FieldValueSchema,
    incident: FieldValueSchema,
    peopleCount: FieldValueSchema,
  }),
  generalArea: z.string().trim().max(120).nullable(),
  missingDetails: z.array(z.string().trim().min(1).max(80)).max(6),
  contradictions: z.array(ContradictionSchema).max(3),
  identifyingNames: z.array(z.string().trim().min(1).max(80)).max(10),
  resourceIds: z.array(z.string().max(40)).max(8),
  callScript: BilingualSchema,
  report: BilingualSchema,
  heard: z.string().trim().max(1200).nullable(),
  language: z.enum(['en', 'hi', 'hinglish', 'mixed']),
});
export type Analysis = z.infer<typeof AnalysisSchema>;
export type Fields = Analysis['fields'];

/* ----------------------------------------------------------------------------
 * API response
 * ------------------------------------------------------------------------- */

const ApiErrorSchema = z.object({
  code: z.enum(ERROR_CODES),
  retryable: z.boolean(),
  message: z.string(),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

export const AnalyzeResponseSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), analysis: AnalysisSchema }),
  z.object({ ok: z.literal(false), error: ApiErrorSchema }),
]);
export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;
