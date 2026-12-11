import { interpretExistingRecord } from "@/lib/idempotency/decision";
import type { createIdempotencyStore } from "@/lib/idempotency/idempotencyStore";

export type IdempotencyStore = ReturnType<typeof createIdempotencyStore>;

export interface IdempotentResponse {
  status: number;
  body: unknown;
}

export type IdempotentOutcome =
  | { kind: "executed"; response: IdempotentResponse }
  | { kind: "replayed"; response: IdempotentResponse }
  | { kind: "in_progress" }
  | { kind: "key_reused" };

export interface RunIdempotentInput {
  store: IdempotencyStore;
  userId: string | null;
  key: string;
  payload: unknown;
  requestHash: string;
  handler: () => Promise<IdempotentResponse>;
  now?: () => Date;
  ttlMs?: number;
}

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Runs `handler` at most once per (user, key). A retry with the same payload
 * gets the stored response; a different payload is rejected. If the handler
 * throws, the claim is released so the client can retry safely.
 */
export async function runIdempotent(input: RunIdempotentInput): Promise<IdempotentOutcome> {
  const now = input.now ?? (() => new Date());
  const current = now();

  const claim = await input.store.begin({
    userId: input.userId,
    key: input.key,
    requestHash: input.requestHash,
    now: current,
    expiresAt: new Date(current.getTime() + (input.ttlMs ?? DEFAULT_TTL_MS)),
  });

  if (claim.kind === "existing") {
    const decision = interpretExistingRecord(claim.record, input.requestHash);
    if (decision.kind === "replay") {
      return {
        kind: "replayed",
        response: { status: decision.responseStatus, body: decision.responseBody },
      };
    }
    return decision;
  }

  try {
    const response = await input.handler();
    await input.store.complete(claim.id, response.status, response.body);
    return { kind: "executed", response };
  } catch (error) {
    await input.store.release(claim.id);
    throw error;
  }
}
