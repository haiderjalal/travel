import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Tests role isolation and the audit trail against the real migrations on
 * in-process PostgreSQL. Supabase's auth schema and roles are stubbed.
 */

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");
const USER_A = "00000000-0000-4000-8000-00000000000a";
const USER_B = "00000000-0000-4000-8000-00000000000b";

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
  end $$;
  grant usage on schema public to anon, authenticated;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`;

let db: PGlite;

interface QueryOutcome {
  rows: Record<string, unknown>[];
  error?: string;
}

async function asRole(
  role: "anon" | "authenticated",
  sub: string | null,
  sql: string,
  params: unknown[] = [],
): Promise<QueryOutcome> {
  const claims = sub === null ? {} : { sub };
  try {
    const rows = await db.transaction(async (tx) => {
      await tx.exec(`set local role ${role}`);
      await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
      const result = await tx.query<Record<string, unknown>>(sql, params);
      return result.rows;
    });
    return { rows };
  } catch (error) {
    return { rows: [], error: error instanceof Error ? error.message : String(error) };
  }
}

beforeAll(async () => {
  db = await PGlite.create({ extensions: { postgis } });
  await db.exec("create schema if not exists extensions;");
  await db.exec(SETUP_SQL);
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0001_baseline.sql"), "utf8"));
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0002_profiles.sql"), "utf8"));
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0004_roles_and_audit.sql"), "utf8"));
  await db.exec(`insert into auth.users (id) values ('${USER_A}'), ('${USER_B}');`);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("user_roles", () => {
  it("gives every new user the default 'user' role", async () => {
    const result = await db.query<{ role: string }>(
      "select role from public.user_roles where user_id = $1",
      [USER_A],
    );
    expect(result.rows).toEqual([{ role: "user" }]);
  });

  it("denies anonymous visitors any access", async () => {
    const outcome = await asRole("anon", null, "select user_id from public.user_roles");
    expect(outcome.error).toMatch(/permission denied/);
  });

  it("lets a user read only their own role", async () => {
    const own = await asRole("authenticated", USER_A, "select user_id from public.user_roles");
    expect(own.rows).toEqual([{ user_id: USER_A }]);

    const others = await asRole(
      "authenticated",
      USER_A,
      "select user_id from public.user_roles where user_id = $1",
      [USER_B],
    );
    expect(others.rows).toEqual([]);
  });

  it("prevents self-promotion by updating their own role", async () => {
    const outcome = await asRole(
      "authenticated",
      USER_A,
      "update public.user_roles set role = 'admin' where user_id = $1",
      [USER_A],
    );
    expect(outcome.error).toMatch(/permission denied/);
  });

  it("prevents a user from inserting a role row for themselves", async () => {
    const outcome = await asRole(
      "authenticated",
      USER_A,
      "insert into public.user_roles (user_id, role) values ($1, 'admin')",
      [USER_B],
    );
    expect(outcome.error).toMatch(/permission denied/);
  });

  it("rejects roles outside the declared set", async () => {
    const outcome = db.query("update public.user_roles set role = 'superadmin' where user_id = $1", [USER_A]);
    await expect(outcome).rejects.toThrow(/violates check constraint/);
  });

  it("reports the caller's own roles through the helper function", async () => {
    const asUser = await asRole("authenticated", USER_A, "select public.current_user_has_role('user') as ok");
    const asAdmin = await asRole("authenticated", USER_A, "select public.current_user_has_role('admin') as ok");
    expect(asUser.rows).toEqual([{ ok: true }]);
    expect(asAdmin.rows).toEqual([{ ok: false }]);
  });
});

describe("admin_audit_logs", () => {
  it("is unreadable and unwritable for clients", async () => {
    const read = await asRole("authenticated", USER_A, "select id from public.admin_audit_logs");
    const write = await asRole(
      "authenticated",
      USER_A,
      "insert into public.admin_audit_logs (action, target_type, target_id) values ('grant', 'user', 'x')",
    );
    expect(read.error).toMatch(/permission denied/);
    expect(write.error).toMatch(/permission denied/);
  });

  it("accepts an append from the server role and refuses edits and deletes", async () => {
    await db.query(
      "insert into public.admin_audit_logs (actor_id, action, target_type, target_id) values ($1, 'grant_role', 'user', $2)",
      [USER_B, USER_A],
    );
    await expect(
      db.query("update public.admin_audit_logs set action = 'nothing'"),
    ).rejects.toThrow(/append-only/);
    await expect(db.query("delete from public.admin_audit_logs")).rejects.toThrow(/append-only/);
  });

  it("refuses metadata that is not a JSON object", async () => {
    await expect(
      db.query(
        "insert into public.admin_audit_logs (action, target_type, target_id, metadata) values ('x', 'y', 'z', '[1]')",
      ),
    ).rejects.toThrow(/violates check constraint/);
  });
});
