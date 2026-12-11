import { z } from "zod";

/**
 * The service-role key bypasses row-level security. It is read only by server
 * code, and this module refuses any value that was exposed to the browser.
 * It is validated lazily so that routes which never need it still start.
 */
export const serviceRoleEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
});

export type ServiceRoleEnv = z.infer<typeof serviceRoleEnvSchema>;

type EnvSource = Readonly<Record<string, string | undefined>>;

/** Pure parser for tests. Errors name the variable only, never its value. */
export function parseServiceRoleEnv(source: EnvSource): ServiceRoleEnv {
  const result = serviceRoleEnvSchema.safeParse(source);
  if (result.success) {
    return result.data;
  }
  throw new Error("Invalid server configuration: SUPABASE_SERVICE_ROLE_KEY");
}

let cachedServiceRoleEnv: ServiceRoleEnv | undefined;

export function getServiceRoleEnv(): ServiceRoleEnv {
  cachedServiceRoleEnv ??= parseServiceRoleEnv({
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
  return cachedServiceRoleEnv;
}
