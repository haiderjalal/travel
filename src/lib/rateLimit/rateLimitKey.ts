import { isIP } from "node:net";

/**
 * Builds a rate limit key from a scope and the caller's identity. Authenticated
 * users are limited by user ID so shared networks do not block each other;
 * anonymous callers are limited by IP address.
 */
export interface RateLimitSubject {
  userId?: string | null;
  ip?: string | null;
}

/** Returns the IP in canonical form, or null if it is not a valid address. */
export function normaliseIp(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  const candidate = value.trim().toLowerCase();
  return isIP(candidate) === 0 ? null : candidate;
}

export function buildRateLimitKey(scope: string, subject: RateLimitSubject): string {
  if (!/^[a-z][a-z0-9-]{1,39}$/.test(scope)) {
    throw new RangeError("Rate limit scope must be a short lowercase identifier.");
  }
  if (subject.userId) {
    return `${scope}:user:${subject.userId}`;
  }
  const ip = normaliseIp(subject.ip);
  if (!ip) {
    throw new RangeError("Rate limit needs a user ID or a valid IP address.");
  }
  return `${scope}:ip:${ip}`;
}
