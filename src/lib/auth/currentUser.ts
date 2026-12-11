import type { User } from "@supabase/supabase-js";

import { createSupabaseServerClient } from "@/lib/supabase/serverClient";

/**
 * Returns the authenticated user, or null. Uses getUser() (verified with the
 * auth server) rather than getSession(), which reads cookies without verifying them.
 */
export async function getCurrentUser(): Promise<User | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    // Expected for signed-out visitors; not logged to avoid noise.
    return null;
  }
  return data.user;
}
