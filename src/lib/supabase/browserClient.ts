import { createBrowserClient } from "@supabase/ssr";

import { getPublicEnv } from "@/lib/env/publicEnv";

/** Browser Supabase client using the publishable key only. Use in Client Components. */
export function createSupabaseBrowserClient(): ReturnType<typeof createBrowserClient> {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } = getPublicEnv();
  return createBrowserClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY);
}
