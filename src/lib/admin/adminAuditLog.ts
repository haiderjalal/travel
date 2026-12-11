import { z } from "zod";

import { invokeRpcValue, type RpcCaller } from "@/lib/supabase/rpc";

const auditMetadataSchema = z.record(
  z.string().min(1).max(64),
  z.union([z.string().max(300), z.number(), z.boolean(), z.null()]),
);

export const adminAuditEntrySchema = z.object({
  actorId: z.uuid(),
  action: z.string().min(1).max(64),
  targetType: z.string().min(1).max(64),
  targetId: z.string().min(1).max(128),
  metadata: auditMetadataSchema.default({}),
});

export type AdminAuditEntry = z.input<typeof adminAuditEntrySchema>;

/**
 * Appends one entry to the admin audit trail and returns its id. Entries are
 * append-only in the database. Metadata accepts only flat primitive values, so
 * nested or sensitive payloads cannot be stored by accident.
 */
export async function recordAdminAudit(rpc: RpcCaller, entry: AdminAuditEntry): Promise<string> {
  const parsed = adminAuditEntrySchema.parse(entry);
  return invokeRpcValue<string>(rpc, "record_admin_audit", {
    p_actor_id: parsed.actorId,
    p_action: parsed.action,
    p_target_type: parsed.targetType,
    p_target_id: parsed.targetId,
    p_metadata: parsed.metadata,
  });
}
