import type { RouteRequest, RouteResponse } from '../../api/analyze';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeAnalysis } from '../fixtures';

const generate = vi.fn<(request: unknown) => Promise<string>>();
vi.mock('../../server/gemini', () => ({ createGeminiGenerator: () => generate }));

interface Captured {
  status: number;
  headers: Record<string, string>;
  body: unknown;
}

async function call(
  route: (req: RouteRequest, res: RouteResponse) => Promise<void>,
  init: { method?: string; headers?: RouteRequest['headers']; body?: unknown },
): Promise<Captured> {
  const captured: Captured = { status: 0, headers: {}, body: undefined };
  const res: RouteResponse = {
    setHeader: (name, value) => {
      captured.headers[name.toLowerCase()] = value;
    },
    status: (code) => {
      if (code < 100) throw new RangeError(`Invalid status code: ${code}`);
      captured.status = code;
      return {
        json: (body: unknown) => {
          captured.body = body;
        },
      };
    },
  };
  await route({ method: init.method ?? 'POST', headers: init.headers ?? {}, body: init.body }, res);
  return captured;
}

async function loadRoute() {
  vi.resetModules();
  vi.stubEnv('GEMINI_API_KEY', 'test-key');
  return (await import('../../api/analyze')).route;
}

beforeEach(() => {
  generate.mockReset();
  vi.unstubAllEnvs();
});

describe('POST /api/analyze', () => {
  it('returns 200 with no-store on success', async () => {
    generate.mockResolvedValue(JSON.stringify(makeAnalysis()));
    const route = await loadRoute();
    const res = await call(route, { body: { text: 'fire' }, headers: { 'x-real-ip': '1.1.1.1' } });
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('answers non-POST with 405 and Allow: POST', async () => {
    const route = await loadRoute();
    const res = await call(route, { method: 'GET' });
    expect(res.status).toBe(405);
    expect(res.headers.allow).toBe('POST');
    expect(generate).not.toHaveBeenCalled();
  });

  it('maps network failures to 503 instead of crashing on status 0', async () => {
    generate.mockRejectedValue(new TypeError('fetch failed'));
    const route = await loadRoute();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = await call(route, { body: { text: 'secret details' } });
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ ok: false, error: { code: 'network' } });
    expect(errors).toHaveBeenCalledWith(JSON.stringify({ code: 'network', status: 503 }));
    expect(JSON.stringify(errors.mock.calls)).not.toContain('secret details');
    errors.mockRestore();
  });

  it('returns 500 without a key, and a safe 500 if anything throws', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.resetModules();
    const noKey = (await import('../../api/analyze')).route;
    expect((await call(noKey, { body: { text: 'x' } })).status).toBe(500);

    const route = await loadRoute();
    const res = await call(route, {
      body: { text: 'x' },
      headers: {
        get origin(): string {
          throw new Error('boom');
        },
      },
    });
    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ ok: false, error: { code: 'unknown' } });
    errors.mockRestore();
  });

  it('rejects cross-site requests with 403', async () => {
    const route = await loadRoute();
    const res = await call(route, {
      body: { text: 'x' },
      headers: { origin: 'https://evil.example', host: 'lifebridge.example' },
    });
    expect(res.status).toBe(403);
  });

  it('rate-limits one client after 10 requests a minute', async () => {
    generate.mockResolvedValue(JSON.stringify(makeAnalysis()));
    const route = await loadRoute();
    const headers = { 'x-real-ip': '9.9.9.9' };
    for (let i = 0; i < 10; i += 1) {
      expect((await call(route, { body: { text: 'x' }, headers })).status).toBe(200);
    }
    const limited = await call(route, { body: { text: 'x' }, headers });
    expect(limited.status).toBe(429);
    expect(limited.headers['retry-after']).toBe('60');
    const other = await call(route, { body: { text: 'x' }, headers: { 'x-real-ip': '8.8.8.8' } });
    expect(other.status).toBe(200);
  });
});
