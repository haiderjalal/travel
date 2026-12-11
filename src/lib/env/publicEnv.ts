import { z } from "zod";

/**
 * Browser-safe Supabase configuration. Only the URL and the publishable (anon)
 * key may use the NEXT_PUBLIC_ prefix; the service-role key must never be added here.
 *
 * Next.js inlines NEXT_PUBLIC_* values only when they are referenced by their full
 * literal name, so `getPublicEnv()` reads each variable explicitly.
 */
export const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url({ protocol: /^https$/ }),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

type EnvSource = Readonly<Record<string, string | undefined>>;

/** Pure parser for tests. Errors name the variables only, never their values. */
export function parsePublicEnv(source: EnvSource): PublicEnv {
  const result = publicEnvSchema.safeParse(source);
  if (result.success) {
    return result.data;
  }

  const names = new Set(
    result.error.issues.map((issue) => String(issue.path[0] ?? "unknown")),
  );
  throw new Error(
    `Invalid public environment configuration: ${[...names].sort().join(", ")}`,
  );
}

let cachedPublicEnv: PublicEnv | undefined;

export function getPublicEnv(): PublicEnv {
  cachedPublicEnv ??= parsePublicEnv({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
  return cachedPublicEnv;
}
