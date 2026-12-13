import type { VercelRequest, VercelResponse } from '@vercel/node';
import { appError } from '../shared/errors.js';
import { createGeminiGenerator, type GenerateAnalysis } from '../server/gemini.js';
import { errorResult, handleAnalyze, type HandlerResult } from '../server/handler.js';

let cachedGenerator: GenerateAnalysis | null = null;

function generator(): GenerateAnalysis | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  cachedGenerator ??= createGeminiGenerator(apiKey, process.env.GEMINI_MODEL);
  return cachedGenerator;
}

async function respond(req: VercelRequest): Promise<HandlerResult> {
  if (req.method !== 'POST') return errorResult(appError('invalid_request'));
  const generate = generator();
  if (!generate) return errorResult(appError('server_misconfigured'));
  return handleAnalyze(req.body, generate);
}

/** Vercel entry point. Never logs request bodies; errors are reduced to a code. */
export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const result = await respond(req);
  res.setHeader('Cache-Control', 'no-store');
  res.status(result.status).json(result.body);
}
