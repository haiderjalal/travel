import { z } from "zod";

import { invokeRpcValue, type RpcCaller } from "@/lib/supabase/rpc";

const MAX_BATCH_SIZE = 10_000;

const batchSizeSchema = z.number().int().min(1).max(MAX_BATCH_SIZE);

/**
 * Deletes one batch of expired rate-limit counters and returns how many were
 * removed. Callers repeat until the result is 0, so cleanup never holds a long lock.
 */
export async function deleteExpiredRateLimitCounters(rpc: RpcCaller, batchSize: number): Promise<number> {
  const parsedBatchSize = batchSizeSchema.parse(batchSize);
  const deleted = await invokeRpcValue<number | string>(rpc, "delete_expired_rate_limit_counters", {
    p_batch_size: parsedBatchSize,
  });
  return Number(deleted);
}
