import { randomUUID } from "node:crypto";

/** Accepts only short, plain identifiers from the client. Anything else is replaced. */
const VALID_REQUEST_ID = /^[A-Za-z0-9-]{8,64}$/;

/**
 * Reuses a well-formed incoming request ID so traces line up across services,
 * otherwise generates one. The incoming header is untrusted and never echoed
 * unless it matches the strict pattern above.
 */
export function resolveRequestId(incoming: string | null | undefined): string {
  if (incoming && VALID_REQUEST_ID.test(incoming)) {
    return incoming;
  }
  return randomUUID();
}
