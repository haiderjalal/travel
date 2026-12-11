import { z } from "zod";

/**
 * Server-only environment contract.
 *
 * Only variables that the codebase actually consumes are validated here.
 * Other variables listed in `.env.example` are added to this schema by the
 * task that first uses them (e.g. Supabase in T008/T010), so startup never
 * fails on configuration nothing reads yet.
 */
export const serverEnvSchema = z.object({
  APP_BASE_URL: z.url({ protocol: /^https?$/ }),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

/** Raised when configuration is invalid. Carries variable names only, never values. */
export class EnvValidationError extends Error {
  readonly missingOrInvalid: readonly string[];

  constructor(missingOrInvalid: readonly string[]) {
    super(
      `Invalid environment configuration: ${missingOrInvalid.join(", ")}`,
    );
    this.name = "EnvValidationError";
    this.missingOrInvalid = missingOrInvalid;
  }
}

type EnvSource = Readonly<Record<string, string | undefined>>;

/**
 * Pure parser so it can be tested without touching process.env.
 * Error details expose the variable name only: echoing values could leak secrets into logs.
 */
export function parseServerEnv(source: EnvSource): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
  if (result.success) {
    return result.data;
  }

  const names = new Set(
    result.error.issues.map((issue) => String(issue.path[0] ?? "unknown")),
  );
  throw new EnvValidationError([...names].sort());
}

let cachedServerEnv: ServerEnv | undefined;

/**
 * Lazily validates process.env once per server process.
 * Must only be imported from server code; never reference this from a Client Component.
 */
export function getServerEnv(): ServerEnv {
  cachedServerEnv ??= parseServerEnv(process.env);
  return cachedServerEnv;
}
