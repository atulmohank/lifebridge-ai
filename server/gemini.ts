import { GoogleGenAI, type Part } from '@google/genai';
import { LIMITS } from '../shared/limits.js';
import type { ParsedAnalyzeRequest } from '../shared/schema.js';
import { ANALYSIS_JSON_SCHEMA, SYSTEM_INSTRUCTION, buildUserPrompt } from './prompt.js';

export type GenerateAnalysis = (request: ParsedAnalyzeRequest) => Promise<string>;

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

function partsFor(request: ParsedAnalyzeRequest): Part[] {
  const media = [request.image, request.audio].flatMap((m) =>
    m ? [{ inlineData: { mimeType: m.mimeType, data: m.data } }] : [],
  );
  return [...media, { text: buildUserPrompt(request) }];
}

/** Creates the production generator. The client is built once per cold start and reused. */
export function createGeminiGenerator(apiKey: string, model = DEFAULT_MODEL): GenerateAnalysis {
  const ai = new GoogleGenAI({ apiKey });

  return async (request) => {
    const response = await ai.models.generateContent({
      model,
      contents: [{ role: 'user', parts: partsFor(request) }],
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseJsonSchema: ANALYSIS_JSON_SCHEMA,
        temperature: 0.2,
        abortSignal: AbortSignal.timeout(LIMITS.requestTimeoutMs),
        httpOptions: { timeout: LIMITS.requestTimeoutMs },
      },
    });
    return response.text ?? '';
  };
}
