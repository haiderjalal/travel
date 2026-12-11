import "server-only";

import { createSupabaseRpcCaller, type RpcCaller } from "@/lib/supabase/rpc";
import { getSupabaseAdminClient } from "@/lib/supabase/adminClient";

/** RPC caller for server code, using the service-role key. Never use from the browser. */
export function getServerRpc(): RpcCaller {
  return createSupabaseRpcCaller(getSupabaseAdminClient());
}
