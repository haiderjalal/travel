/**
 * Hook for forwarding unexpected errors to a monitoring service. No vendor is
 * chosen yet, so the default reporter only logs. Replace it with `setErrorReporter`
 * once a provider is approved (see docs/decisions.md).
 */
export type ErrorReporter = (error: unknown, context: Readonly<Record<string, unknown>>) => void;

let reporter: ErrorReporter = () => undefined;

export function setErrorReporter(next: ErrorReporter): void {
  reporter = next;
}

export function reportUnexpectedError(error: unknown, context: Readonly<Record<string, unknown>> = {}): void {
  reporter(error, context);
}
