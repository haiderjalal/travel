import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getPublicEnv } from "@/lib/env/publicEnv";
import { getServiceRoleEnv } from "@/lib/env/serviceRoleEnv";

let cachedAdminClient: SupabaseClient | undefined;

/**
 * Server-only client that bypasses row-level security. Every query made through
 * it must enforce its own access rules. Never import this from a Client Component
 * or a file that is bundled for the browser; the `server-only` import enforces that.
 */
export function getSupabaseAdminClient(): SupabaseClient {
  if (!cachedAdminClient) {
    const { NEXT_PUBLIC_SUPABASE_URL } = getPublicEnv();
    const { SUPABASE_SERVICE_ROLE_KEY } = getServiceRoleEnv();
    cachedAdminClient = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return cachedAdminClient;
}
