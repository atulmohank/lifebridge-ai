import type { IncomingHttpHeaders } from 'node:http';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { appError } from '../shared/errors.js';
import { createGeminiGenerator, type GenerateAnalysis } from '../server/gemini.js';
import { RATE_LIMIT, clientKey, createRateLimiter, isSameOrigin } from '../server/guards.js';
import { errorResult, handleAnalyze, type HandlerResult } from '../server/handler.js';

/** Seconds until a rate-limited client may try again: one full window. */
const RETRY_AFTER_SECONDS = String(Math.ceil(RATE_LIMIT.windowMs / 1000));

let cachedGenerator: GenerateAnalysis | null = null;
const allowRequest = createRateLimiter();

function generator(): GenerateAnalysis | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  cachedGenerator ??= createGeminiGenerator(apiKey, process.env.GEMINI_MODEL || undefined);
  return cachedGenerator;
}

/** The parts of the request and response this route uses (Vercel's types satisfy them). */
export interface RouteRequest {
  readonly method?: string;
  readonly headers: IncomingHttpHeaders;
  readonly body: unknown;
}

export interface RouteResponse {
  setHeader(name: string, value: string): unknown;
  status(code: number): { json(body: unknown): unknown };
}

async function respond(req: RouteRequest): Promise<HandlerResult> {
  if (req.method !== 'POST') return errorResult(appError('method_not_allowed'));
  if (!isSameOrigin(req.headers)) return errorResult(appError('forbidden'));
  if (!allowRequest(clientKey(req.headers))) return errorResult(appError('rate_limited'));
  const generate = generator();
  if (!generate) return errorResult(appError('server_misconfigured'));
  return handleAnalyze(req.body, generate);
}

async function safeRespond(req: RouteRequest): Promise<HandlerResult> {
  try {
    return await respond(req);
  } catch {
    return errorResult(appError('unknown'));
  }
}

/** Never logs request bodies; server errors are logged as a code and status only. */
export async function route(req: RouteRequest, res: RouteResponse): Promise<void> {
  const result = await safeRespond(req);
  res.setHeader('Cache-Control', 'no-store');
  if (result.status === 405) res.setHeader('Allow', 'POST');
  if (result.status === 429) res.setHeader('Retry-After', RETRY_AFTER_SECONDS);
  if (result.status >= 500 && !result.body.ok) {
    console.error(JSON.stringify({ code: result.body.error.code, status: result.status }));
  }
  res.status(result.status).json(result.body);
}

/** Vercel entry point. */
export default function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  return route(req, res);
}
