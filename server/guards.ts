import type { IncomingHttpHeaders } from 'node:http';

/** Abuse protection for /api/analyze. Per-instance only; see README "Limits". */

export const RATE_LIMIT = { requests: 10, windowMs: 60_000, maxKeys: 5_000 } as const;

export type RateCheck = (key: string, now?: number) => boolean;

/**
 * Sliding-window limiter: allows `requests` per `windowMs` per key. State lives in this
 * closure only, and the oldest keys are evicted once `maxKeys` is reached.
 */
export function createRateLimiter(
  requests: number = RATE_LIMIT.requests,
  windowMs: number = RATE_LIMIT.windowMs,
  maxKeys: number = RATE_LIMIT.maxKeys,
): RateCheck {
  const hits = new Map<string, number[]>();
  return (key, now = Date.now()) => {
    const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
    if (recent.length >= requests) {
      hits.set(key, recent);
      return false;
    }
    hits.delete(key);
    hits.set(key, [...recent, now]);
    if (hits.size > maxKeys) {
      const oldest = hits.keys().next().value;
      if (oldest !== undefined) hits.delete(oldest);
    }
    return true;
  };
}

function header(headers: IncomingHttpHeaders, name: string): string | undefined {
  const value = headers[name];
  return Array.isArray(value) ? value[0] : value;
}

/** Client IP as set by the Vercel edge (x-real-ip), falling back to x-forwarded-for. */
export function clientKey(headers: IncomingHttpHeaders): string {
  const forwarded = header(headers, 'x-forwarded-for')?.split(',')[0]?.trim();
  return header(headers, 'x-real-ip') ?? (forwarded || 'unknown');
}

/**
 * Rejects cross-site browser requests. Requests without Origin / Sec-Fetch-Site (curl,
 * server-to-server) are allowed; the rate limit still applies to them.
 */
export function isSameOrigin(headers: IncomingHttpHeaders): boolean {
  const site = header(headers, 'sec-fetch-site');
  if (site !== undefined && site !== 'same-origin' && site !== 'none') return false;
  const origin = header(headers, 'origin');
  if (origin === undefined) return true;
  const host = header(headers, 'x-forwarded-host') ?? header(headers, 'host');
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
