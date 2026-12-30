export interface RateLimitConfig {
	windowMs: number;
	maxRequests: number;
}

export interface RateLimitResult {
	allowed: boolean;
	remaining: number;
	retryAfterSeconds: number;
}

const buckets = new Map<string, number[]>();

/**
 * Sliding-window rate limiter keyed by scope + identifier (e.g. IP + normalized email).
 */
export function checkRateLimit(key: string, config: RateLimitConfig, nowMs = Date.now()): RateLimitResult {
	const windowStart = nowMs - config.windowMs;
	const existing = buckets.get(key) ?? [];
	const recent = existing.filter((ts) => ts > windowStart);

	if (recent.length >= config.maxRequests) {
		const oldestInWindow = recent[0] ?? nowMs;
		const retryAfterMs = Math.max(0, oldestInWindow + config.windowMs - nowMs);
		buckets.set(key, recent);
		return {
			allowed: false,
			remaining: 0,
			retryAfterSeconds: Math.ceil(retryAfterMs / 1000)
		};
	}

	recent.push(nowMs);
	buckets.set(key, recent);

	// Opportunistic cleanup to keep memory bounded
	if (buckets.size > 5000) {
		for (const [k, timestamps] of buckets.entries()) {
			if (timestamps.length === 0 || timestamps[timestamps.length - 1] <= windowStart) {
				buckets.delete(k);
			}
		}
	}

	return {
		allowed: true,
		remaining: Math.max(0, config.maxRequests - recent.length),
		retryAfterSeconds: 0
	};
}

export function resetRateLimitBucket(key: string): void {
	buckets.delete(key);
}
