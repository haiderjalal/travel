import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";

import { getCurrentUser } from "@/lib/auth/currentUser";

interface RequireUserOptions {
  /** Path to send signed-out visitors to, for example `/en/sign-in`. */
  signInPath: string;
}

/**
 * Guard for Server Components and Route Handlers that need a signed-in user.
 * Redirects anonymous visitors. Authorization for data access is still enforced by RLS.
 */
export async function requireUser(options: RequireUserOptions): Promise<User> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(options.signInPath);
  }
  return user;
}
