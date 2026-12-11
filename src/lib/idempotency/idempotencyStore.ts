import type { IdempotencyRecord } from "@/lib/idempotency/decision";
import { invokeRpcRows, invokeRpcValue, type RpcCaller } from "@/lib/supabase/rpc";

export type BeginResult =
  | { kind: "created"; id: string }
  | { kind: "existing"; record: IdempotencyRecord };

export interface BeginInput {
  userId: string | null;
  key: string;
  requestHash: string;
  expiresAt: Date;
}

/** Row shape returned by claim_idempotency_key (migration 0007). */
interface ClaimRow {
  was_created: boolean;
  record_id: string;
  record_hash: string;
  record_status: string;
  record_response_status: number | null;
  record_response_body: unknown;
}

function toRecord(row: ClaimRow): IdempotencyRecord {
  return {
    id: row.record_id,
    requestHash: row.record_hash,
    status: row.record_status === "completed" ? "completed" : "in_progress",
    responseStatus: row.record_response_status,
    responseBody: row.record_response_body ?? null,
  };
}

/**
 * Idempotency storage backed by database functions called over RPC. The claim
 * is atomic inside the database, so concurrent requests with one key cannot
 * both create a record.
 */
export function createIdempotencyStore(rpc: RpcCaller): {
  begin(input: BeginInput): Promise<BeginResult>;
  complete(id: string, responseStatus: number, responseBody: unknown): Promise<void>;
  release(id: string): Promise<void>;
} {
  return {
    async begin(input) {
      const rows = await invokeRpcRows<ClaimRow>(rpc, "claim_idempotency_key", {
        p_user_id: input.userId,
        p_key: input.key,
        p_request_hash: input.requestHash,
        p_expires_at: input.expiresAt.toISOString(),
      });
      const row = rows[0];
      if (row === undefined) {
        throw new Error("Idempotency claim returned no record.");
      }
      if (row.was_created) {
        return { kind: "created", id: row.record_id };
      }
      return { kind: "existing", record: toRecord(row) };
    },

    async complete(id, responseStatus, responseBody) {
      await invokeRpcValue<boolean>(rpc, "complete_idempotency_key", {
        p_id: id,
        p_response_status: responseStatus,
        p_response_body: responseBody ?? null,
      });
    },

    async release(id) {
      await invokeRpcValue<boolean>(rpc, "release_idempotency_key", { p_id: id });
    },
  };
}
