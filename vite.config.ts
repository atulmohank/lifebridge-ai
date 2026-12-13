import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { IncomingMessage } from 'node:http';
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';

const MAX_BODY_BYTES = 4_500_000;

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return null;
  }
}

/** Serves /api/analyze during `vite dev` with the same handler Vercel runs in production. */
function localApi(env: Record<string, string>): Plugin {
  return {
    name: 'lifebridge-local-api',
    configureServer(server: ViteDevServer) {
      server.middlewares.use('/api/analyze', async (req, res) => {
        const { handleAnalyze, errorResult } = await server.ssrLoadModule('/server/handler.ts');
        const { createGeminiGenerator } = await server.ssrLoadModule('/server/gemini.ts');
        const { appError } = await server.ssrLoadModule('/shared/errors.ts');
        const result = env.GEMINI_API_KEY
          ? await handleAnalyze(
              await readJson(req),
              createGeminiGenerator(env.GEMINI_API_KEY, env.GEMINI_MODEL),
            )
          : errorResult(appError('server_misconfigured'));
        res.statusCode = result.status;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(result.body));
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), localApi(loadEnv(mode, process.cwd(), ''))],
  build: { target: 'es2022', sourcemap: false },
}));
