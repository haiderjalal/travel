export interface IdempotencyRecord {
  id: string;
  requestHash: string;
  status: "in_progress" | "completed";
  responseStatus: number | null;
  responseBody: unknown;
}

export type ExistingRecordOutcome =
  | { kind: "replay"; responseStatus: number; responseBody: unknown }
  | { kind: "in_progress" }
  | { kind: "key_reused" };

/**
 * Decides what to do with a key that already exists. Pure, so the rules are
 * easy to test: a different payload is never replayed, and a finished request
 * returns its stored response.
 */
export function interpretExistingRecord(
  record: IdempotencyRecord,
  requestHash: string,
): ExistingRecordOutcome {
  if (record.requestHash !== requestHash) {
    return { kind: "key_reused" };
  }
  if (record.status === "in_progress" || record.responseStatus === null) {
    return { kind: "in_progress" };
  }
  return {
    kind: "replay",
    responseStatus: record.responseStatus,
    responseBody: record.responseBody,
  };
}
