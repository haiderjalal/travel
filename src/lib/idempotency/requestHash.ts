import { createHash } from "node:crypto";

/** Sorts object keys recursively so equivalent payloads serialise identically. */
function canonicalise(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalise);
  }
  if (value !== null && typeof value === "object") {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      sorted[key] = canonicalise((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return value;
}

/**
 * SHA-256 of the canonical JSON payload. Used to detect a reused key with a
 * different payload, which must be rejected rather than replayed.
 */
export function hashRequest(payload: unknown): string {
  return createHash("sha256").update(JSON.stringify(canonicalise(payload))).digest("hex");
}
