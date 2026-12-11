import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Checks bucket configuration and object policies against the real migration.
 * Supabase's storage schema is stubbed with only the parts the policy uses.
 */

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");
const USER_A = "00000000-0000-4000-8000-00000000000a";

const STORAGE_STUB_SQL = `
  do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  end $$;
  create schema if not exists auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif((nullif(current_setting('request.jwt.claims', true), '')::json) ->> 'sub', '')::uuid
  $$;
  create schema if not exists storage;
  create table storage.buckets (
    id text primary key,
    name text not null,
    public boolean not null default false,
    file_size_limit bigint,
    allowed_mime_types text[]
  );
  create table storage.objects (
    id uuid primary key default gen_random_uuid(),
    bucket_id text references storage.buckets (id),
    name text not null
  );
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon, authenticated;
  grant select on storage.objects to anon, authenticated;
  grant select on storage.buckets to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`;

let db: PGlite;

async function asRole(
  role: "anon" | "authenticated",
  sql: string,
  sub: string | null = null,
): Promise<{ rows: Record<string, unknown>[]; error?: string }> {
  try {
    const rows = await db.transaction(async (tx) => {
      await tx.exec(`set local role ${role}`);
      await tx.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify(sub === null ? {} : { sub }),
      ]);
      return (await tx.query<Record<string, unknown>>(sql)).rows;
    });
    return { rows };
  } catch (error) {
    return { rows: [], error: error instanceof Error ? error.message : String(error) };
  }
}

beforeAll(async () => {
  db = await PGlite.create({ extensions: { postgis } });
  await db.exec("create schema if not exists extensions;");
  await db.exec(STORAGE_STUB_SQL);
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0001_baseline.sql"), "utf8"));
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0005_storage_buckets.sql"), "utf8"));
  await db.exec(`
    insert into storage.objects (bucket_id, name) values
      ('public-media', 'destinations/hunza.jpg'),
      ('private-media', '${USER_A}/trip-photo.jpg');
  `);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("storage buckets", () => {
  it("creates a public bucket and a private bucket with size and type limits", async () => {
    const result = await db.query<{ id: string; public: boolean; file_size_limit: number }>(
      "select id, public, file_size_limit from storage.buckets order by id",
    );
    expect(result.rows).toEqual([
      { id: "private-media", public: false, file_size_limit: 5242880 },
      { id: "public-media", public: true, file_size_limit: 5242880 },
    ]);
  });
});

describe("storage object policies", () => {
  it("lets anonymous visitors read public media", async () => {
    const outcome = await asRole("anon", "select name from storage.objects where bucket_id = 'public-media'");
    expect(outcome.rows).toEqual([{ name: "destinations/hunza.jpg" }]);
  });

  it("hides private media from anonymous visitors and from its own owner", async () => {
    const anon = await asRole("anon", "select name from storage.objects where bucket_id = 'private-media'");
    const owner = await asRole(
      "authenticated",
      "select name from storage.objects where bucket_id = 'private-media'",
      USER_A,
    );
    expect(anon.rows).toEqual([]);
    expect(owner.rows).toEqual([]);
  });

  it("denies clients any write to storage objects", async () => {
    const insert = await asRole(
      "authenticated",
      "insert into storage.objects (bucket_id, name) values ('public-media', 'x.jpg')",
      USER_A,
    );
    expect(insert.error).toMatch(/permission denied|row-level security/);
  });
});
