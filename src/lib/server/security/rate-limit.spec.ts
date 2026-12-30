import { describe, expect, it } from 'vitest';
import { checkRateLimit, resetRateLimitBucket } from './rate-limit';

describe('sliding-window rate limiter', () => {
	it('allows requests within limit and blocks once exceeded', () => {
		const key = 'test:login:user@example.com';
		resetRateLimitBucket(key);

		const r1 = checkRateLimit(key, { windowMs: 60_000, maxRequests: 2 }, 1000);
		const r2 = checkRateLimit(key, { windowMs: 60_000, maxRequests: 2 }, 2000);
		const r3 = checkRateLimit(key, { windowMs: 60_000, maxRequests: 2 }, 3000);

		expect(r1.allowed).toBe(true);
		expect(r2.allowed).toBe(true);
		expect(r3.allowed).toBe(false);
		expect(r3.retryAfterSeconds).toBeGreaterThan(0);

		// Window expires after 60s
		const r4 = checkRateLimit(key, { windowMs: 60_000, maxRequests: 2 }, 62_000);
		expect(r4.allowed).toBe(true);
	});
});
