const REDACTED = "[REDACTED]";

/**
 * Field names whose values must never reach logs: credentials, tokens and
 * personal data. Matching is case-insensitive and on substrings so variants
 * such as `accessToken` or `customer_email` are covered too.
 */
const SENSITIVE_KEY_PATTERN =
  /pass(word)?|secret|token|authorization|cookie|api[_-]?key|service[_-]?role|email|phone|address|body|message/i;

export type LogValue = string | number | boolean | null | undefined;

/** Returns a copy of `fields` with sensitive values replaced. Never mutates the input. */
export function redactFields(fields: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    result[key] = SENSITIVE_KEY_PATTERN.test(key) ? REDACTED : value;
  }
  return result;
}
