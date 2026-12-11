import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Guards row-level security coverage. Every table in the public schema must
 * have RLS enabled, so a new table cannot ship open by accident. Tables that
 * are intentionally reachable only by the service role still need RLS on.
 */

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");
const MIGRATION_FILES = [
  "0001_baseline.sql",
  "0002_profiles.sql",
  "0003_idempotency.sql",
  "0004_roles_and_audit.sql",
  "0005_storage_buckets.sql",
  "0006_destinations.sql",
];

const AUTH_STUB = `
  create schema if not exists auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif((nullif(current_setting('request.jwt.claims', true), '')::json) ->> 'sub', '')::uuid
  $$;
  create schema if not exists storage;
  create table storage.buckets (id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(),
    bucket_id text references storage.buckets (id), name text);
  do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
  end $$;
`;

let db: PGlite;

beforeAll(async () => {
  db = await PGlite.create({ extensions: { postgis } });
  await db.exec("create schema if not exists extensions;");
  await db.exec(AUTH_STUB);
  for (const file of MIGRATION_FILES) {
    await db.exec(readFileSync(join(MIGRATIONS_DIR, file), "utf8"));
  }
}, 120_000);

afterAll(async () => {
  await db?.close();
});

interface TableRlsRow {
  table_name: string;
  rls_enabled: boolean;
}

describe("row-level security coverage", () => {
  it("enables RLS on every table in the public schema", async () => {
    const result = await db.query<TableRlsRow>(`
      select c.relname as table_name, c.relrowsecurity as rls_enabled
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'
      order by c.relname
    `);

    const withoutRls = result.rows.filter((row) => !row.rls_enabled).map((row) => row.table_name);
    expect(withoutRls).toEqual([]);
    expect(result.rows.length).toBeGreaterThan(0);
  });

  it("covers every table this project has created so far", async () => {
    const result = await db.query<{ table_name: string }>(`
      select c.relname as table_name from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'
    `);
    expect(result.rows.map((row) => row.table_name).sort()).toEqual([
      "admin_audit_logs",
      "attractions",
      "destination_media",
      "destination_tag_links",
      "destination_tags",
      "destinations",
      "idempotency_records",
      "profiles",
      "regions",
      "user_roles",
    ]);
  });
});
