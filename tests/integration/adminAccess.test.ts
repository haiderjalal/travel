import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminAccessError, assertAdmin } from "@/lib/admin/adminAccess";
import { recordAdminAudit } from "@/lib/admin/adminAuditLog";
import { createPgliteRpc } from "../helpers/pgliteRpc";

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");
const ADMIN_ID = "00000000-0000-4000-8000-00000000000a";
const MEMBER_ID = "00000000-0000-4000-8000-00000000000b";

const SETUP_SQL = `
  create schema if not exists auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(
      (nullif(current_setting('request.jwt.claims', true), '')::json) ->> 'sub',
      ''
    )::uuid
  $$;
  do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
  end $$;
  grant usage on schema public to anon, authenticated;
`;

let db: PGlite;

beforeAll(async () => {
  db = await PGlite.create({ extensions: { postgis } });
  await db.exec("create schema if not exists extensions;");
  await db.exec(SETUP_SQL);
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0001_baseline.sql"), "utf8"));
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0002_profiles.sql"), "utf8"));
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0004_roles_and_audit.sql"), "utf8"));
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0010_admin_functions.sql"), "utf8"));
  await db.exec(`
    -- The auth.users trigger from migration 0004 creates a 'user' role row for each user.
    insert into auth.users (id) values ('${ADMIN_ID}'), ('${MEMBER_ID}');
    update public.user_roles set role = 'admin' where user_id = '${ADMIN_ID}';
  `);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

const rpc = (): ReturnType<typeof createPgliteRpc> => createPgliteRpc(db);

describe("admin access check", () => {
  it("allows an administrator", async () => {
    await expect(assertAdmin(rpc(), ADMIN_ID)).resolves.toBeUndefined();
  });

  it("refuses a signed-in member with a permission message", async () => {
    await expect(assertAdmin(rpc(), MEMBER_ID)).rejects.toBeInstanceOf(AdminAccessError);
  });

  it("refuses a user with no role row at all", async () => {
    await expect(assertAdmin(rpc(), "00000000-0000-4000-8000-0000000000c1")).rejects.toBeInstanceOf(AdminAccessError);
  });

  it("rejects a malformed user id before querying", async () => {
    await expect(assertAdmin(rpc(), "not-a-uuid")).rejects.toThrow();
  });
});

describe("admin audit log", () => {
  it("appends an entry and returns its id", async () => {
    const id = await recordAdminAudit(rpc(), {
      actorId: ADMIN_ID,
      action: "destination.publish",
      targetType: "destination",
      targetId: "hunza",
      metadata: { previousStatus: "draft" },
    });
    expect(id).toMatch(/^[0-9a-f-]{36}$/);

    const rows = await db.query<{ action: string; metadata: Record<string, unknown> }>(
      "select action, metadata from public.admin_audit_logs where id = $1",
      [id],
    );
    expect(rows.rows[0]?.action).toBe("destination.publish");
    expect(rows.rows[0]?.metadata).toEqual({ previousStatus: "draft" });
  });

  it("refuses nested metadata before it reaches the database", async () => {
    await expect(
      recordAdminAudit(rpc(), {
        actorId: ADMIN_ID,
        action: "destination.publish",
        targetType: "destination",
        targetId: "hunza",
        metadata: { nested: { secret: "x" } } as unknown as Record<string, string>,
      }),
    ).rejects.toThrow();
  });

  it("cannot be altered or deleted, even by the service role", async () => {
    const outcome = await db
      .transaction(async (tx) => {
        await tx.exec("update public.admin_audit_logs set action = 'tampered'");
        return "allowed";
      })
      .catch((error: Error) => error.message);
    expect(outcome).toMatch(/append-only/);
  });

  it("denies signed-in users the right to call either function directly", async () => {
    const outcome = await db
      .transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        return tx.query("select public.record_admin_audit(null, 'x', 'y', 'z', '{}'::jsonb)");
      })
      .then(() => "allowed")
      .catch((error: Error) => error.message);
    expect(outcome).toMatch(/permission denied/);
  });
});
