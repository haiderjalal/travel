import type { RateLimitStore } from "@/lib/rateLimit/rateLimiter";

/**
 * Test-only store. It is not shared across processes, so it must never be
 * imported by application code. Production needs a shared store (ADR-0008).
 */
export function createMemoryRateLimitStore(): RateLimitStore & { reset(): void } {
  const counters = new Map<string, { count: number; expiresAt: number }>();
  return {
    async incrementWindow(key, ttlMs) {
      const now = Date.now();
      const existing = counters.get(key);
      if (existing && existing.expiresAt > now) {
        existing.count += 1;
        return existing.count;
      }
      counters.set(key, { count: 1, expiresAt: now + ttlMs });
      return 1;
    },
    reset() {
      counters.clear();
    },
  };
}
