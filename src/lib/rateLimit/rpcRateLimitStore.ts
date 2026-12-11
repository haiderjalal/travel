import { z } from "zod";

import type { RateLimitStore } from "@/lib/rateLimit/rateLimiter";
import { invokeRpcValue, type RpcCaller } from "@/lib/supabase/rpc";

/** Largest window the store accepts: one day. Longer windows need a separate design. */
const MAX_WINDOW_MS = 86_400_000;

const incrementInputSchema = z.object({
  key: z.string().min(1).max(200),
  ttlMs: z.number().int().min(1).max(MAX_WINDOW_MS),
});

/**
 * Rate-limit store shared by every server instance, backed by the Supabase
 * database through an atomic RPC (migration 0011). This is an interim store
 * pending the decision in ADR-0008; it implements the same interface a Redis
 * store would, so callers do not change if that decision moves.
 */
export function createRpcRateLimitStore(rpc: RpcCaller): RateLimitStore {
  return {
    async incrementWindow(key, ttlMs) {
      const input = incrementInputSchema.parse({ key, ttlMs });
      const count = await invokeRpcValue<number | string>(rpc, "increment_rate_limit_counter", {
        p_key: input.key,
        p_ttl_ms: input.ttlMs,
      });
      return Number(count);
    },
  };
}
