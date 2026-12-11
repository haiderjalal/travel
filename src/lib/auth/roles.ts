/**
 * Roles recognised by the application. Keep in step with the CHECK constraint in
 * supabase/migrations/0004_roles_and_audit.sql. Authorization decisions must be
 * made on the server; these values are for typing and display only.
 */
export const ROLES = ["user", "provider", "admin"] as const;

export type Role = (typeof ROLES)[number];

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}
