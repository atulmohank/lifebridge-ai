import { describe, expect, it } from 'vitest';
import { clientKey, createRateLimiter, isSameOrigin } from '../../server/guards';

describe('createRateLimiter', () => {
  it('slides the window', () => {
    const allow = createRateLimiter(2, 1000);
    expect(allow('a', 0)).toBe(true);
    expect(allow('a', 100)).toBe(true);
    expect(allow('a', 200)).toBe(false);
    expect(allow('a', 1001)).toBe(true);
  });

  it('evicts the oldest key when full', () => {
    const allow = createRateLimiter(1, 1000, 2);
    allow('a', 0);
    allow('b', 0);
    allow('c', 0);
    expect(allow('a', 1)).toBe(true);
    expect(allow('c', 1)).toBe(false);
  });
});

describe('request guards', () => {
  it('reads the client IP', () => {
    expect(clientKey({ 'x-real-ip': '1.2.3.4' })).toBe('1.2.3.4');
    expect(clientKey({ 'x-forwarded-for': '5.6.7.8, 10.0.0.1' })).toBe('5.6.7.8');
    expect(clientKey({})).toBe('unknown');
  });

  it('accepts same-origin and header-less requests, rejects cross-site', () => {
    expect(isSameOrigin({})).toBe(true);
    expect(isSameOrigin({ origin: 'https://a.app', host: 'a.app' })).toBe(true);
    expect(isSameOrigin({ origin: 'https://b.app', host: 'a.app' })).toBe(false);
    expect(isSameOrigin({ origin: 'not a url', host: 'a.app' })).toBe(false);
    expect(isSameOrigin({ 'sec-fetch-site': 'cross-site' })).toBe(false);
    expect(
      isSameOrigin({ 'sec-fetch-site': 'same-origin', origin: 'https://a.app', host: 'a.app' }),
    ).toBe(true);
  });
});
