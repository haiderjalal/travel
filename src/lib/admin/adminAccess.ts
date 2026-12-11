import { z } from "zod";

import { invokeRpcValue, type RpcCaller } from "@/lib/supabase/rpc";

/** Thrown when a signed-in user is not an administrator. Safe to show as a permission message. */
export class AdminAccessError extends Error {
  constructor() {
    super("Administrator access is required.");
    this.name = "AdminAccessError";
  }
}

const userIdSchema = z.uuid();

/**
 * Server-side administrator check. Call it at the start of every admin mutation;
 * hiding admin screens in the UI is not authorization.
 */
export async function assertAdmin(rpc: RpcCaller, userId: string): Promise<void> {
  const parsedUserId = userIdSchema.parse(userId);
  const isAdmin = await invokeRpcValue<boolean>(rpc, "user_has_role", {
    p_user_id: parsedUserId,
    p_role: "admin",
  });
  if (isAdmin !== true) {
    throw new AdminAccessError();
  }
}
