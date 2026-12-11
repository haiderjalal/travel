/**
 * Atomic counter in a shared store (for example Redis or Upstash). Must increment
 * and set the expiry in one step so concurrent requests cannot race past the limit.
 * Implementations live in src/lib/rateLimit/ and must not be in-memory in production.
 */
export interface RateLimitStore {
  incrementWindow(key: string, ttlMs: number): Promise<number>;
}

export interface RateLimiterOptions {
  store: RateLimitStore;
  /** Maximum allowed requests per key within one window. */
  limit: number;
  windowMs: number;
  now?: () => number;
}

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Epoch milliseconds when the current window ends. */
  resetAt: number;
}

export interface RateLimiter {
  consume(key: string): Promise<RateLimitDecision>;
}

/**
 * Fixed-window limiter. Simple and cheap to share through a store. Its known
 * weakness is a burst at a window boundary, which is acceptable for form
 * submissions and API abuse protection.
 */
export function createRateLimiter(options: RateLimiterOptions): RateLimiter {
  if (!Number.isInteger(options.limit) || options.limit < 1) {
    throw new RangeError("Rate limit must be a positive integer.");
  }
  if (!Number.isInteger(options.windowMs) || options.windowMs < 1000) {
    throw new RangeError("Rate limit window must be at least one second.");
  }

  const now = options.now ?? Date.now;

  return {
    async consume(key) {
      const current = now();
      const windowStart = Math.floor(current / options.windowMs) * options.windowMs;
      const resetAt = windowStart + options.windowMs;
      // Expire the counter once its window ends, so stale keys are not kept.
      const count = await options.store.incrementWindow(
        `${key}:${windowStart}`,
        resetAt - current,
      );

      return {
        allowed: count <= options.limit,
        limit: options.limit,
        remaining: Math.max(0, options.limit - count),
        resetAt,
      };
    },
  };
}
