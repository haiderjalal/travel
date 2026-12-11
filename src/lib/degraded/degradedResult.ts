/**
 * A result the UI can render without knowing how it failed. A provider outage is
 * a normal state, so it is returned as data rather than thrown to the page.
 */
export type DegradedResult<T> =
  | { status: "available"; value: T }
  | { status: "degraded"; reason: "unavailable" };

/**
 * Runs a provider call and converts a failure into a degraded result. Only errors
 * that the adapter already marks as safe are treated as outages, so an unexpected
 * bug still surfaces instead of being hidden.
 */
export async function withDegradation<T>(
  call: () => Promise<T>,
  isOutage: (error: unknown) => boolean,
): Promise<DegradedResult<T>> {
  try {
    return { status: "available", value: await call() };
  } catch (error) {
    if (isOutage(error)) return { status: "degraded", reason: "unavailable" };
    throw error;
  }
}
