import type { PGlite } from "@electric-sql/pglite";

import type { RpcCaller } from "@/lib/supabase/rpc";

/** Functions whose SQL returns rows. The others return a single value. */
const SET_RETURNING_FUNCTIONS = new Set([
  "claim_idempotency_key",
  "list_published_destinations",
]);

/**
 * Calls public functions in PGlite the way PostgREST does: named arguments,
 * JSON for object values, rows for set-returning functions and a value otherwise.
 * It runs the same SQL the production RPC calls run.
 */
export function createPgliteRpc(db: PGlite): RpcCaller {
  return async (fn, args) => {
    const keys = Object.keys(args);
    const named = keys.map((key, index) => `${key} => $${index + 1}`).join(", ");
    const values = keys.map((key) => {
      const value = args[key];
      return typeof value === "object" && value !== null ? JSON.stringify(value) : value;
    });
    const call = `public.${fn}(${named})`;

    try {
      if (SET_RETURNING_FUNCTIONS.has(fn)) {
        const result = await db.query<Record<string, unknown>>(`select * from ${call}`, values);
        return { data: result.rows, error: null };
      }
      const result = await db.query<{ value: unknown }>(`select ${call} as value`, values);
      return { data: result.rows[0]?.value ?? null, error: null };
    } catch (error) {
      return { data: null, error: { message: error instanceof Error ? error.message : String(error) } };
    }
  };
}
