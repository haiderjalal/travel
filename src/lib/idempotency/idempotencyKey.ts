import { z } from "zod";

/**
 * Client-supplied idempotency keys. Restricted to plain identifier characters so
 * a key can never carry markup, control characters or excessive length into logs or SQL.
 */
export const idempotencyKeySchema = z
  .string()
  .min(8, "Idempotency key must be at least 8 characters.")
  .max(128, "Idempotency key must be 128 characters or fewer.")
  .regex(/^[A-Za-z0-9._:-]+$/, "Idempotency key contains unsupported characters.");

export function parseIdempotencyKey(input: unknown): string {
  return idempotencyKeySchema.parse(input);
}
