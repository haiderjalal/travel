import type { SupabaseClient } from "@supabase/supabase-js";

export interface RpcResult {
  data: unknown;
  error: { message: string } | null;
}

/** Calls a database function by name with named arguments. */
export type RpcCaller = (fn: string, args: Record<string, unknown>) => Promise<RpcResult>;

export function createSupabaseRpcCaller(client: SupabaseClient): RpcCaller {
  return async (fn, args) => {
    const { data, error } = await client.rpc(fn, args);
    return { data, error: error ? { message: error.message } : null };
  };
}

/**
 * Calls a set-returning database function. Errors name the function only: the
 * database message can contain SQL, which must not reach logs or users.
 */
export async function invokeRpcRows<T>(
  rpc: RpcCaller,
  fn: string,
  args: Record<string, unknown>,
): Promise<T[]> {
  const { data, error } = await rpc(fn, args);
  if (error) {
    throw new Error(`Database function ${fn} failed.`);
  }
  return Array.isArray(data) ? (data as T[]) : [];
}

/** Calls a function that returns one value. */
export async function invokeRpcValue<T>(
  rpc: RpcCaller,
  fn: string,
  args: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await rpc(fn, args);
  if (error) {
    throw new Error(`Database function ${fn} failed.`);
  }
  return data as T;
}
