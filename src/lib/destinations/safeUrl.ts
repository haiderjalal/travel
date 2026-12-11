const ALLOWED_PROTOCOLS = new Set(["https:", "http:"]);

/**
 * Returns the address only if it is a valid http or https URL. Anything else, such
 * as a javascript: or data: address stored by mistake, becomes null so it is never
 * rendered as a link.
 */
export function toSafeExternalUrl(value: string | null): string | null {
  if (value === null || value.trim() === "") return null;

  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  return ALLOWED_PROTOCOLS.has(url.protocol) ? url.toString() : null;
}
