import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Runs the real migrations against an in-process PostgreSQL and checks the
 * profiles policies. Supabase's `auth` schema is stubbed with just enough to
 * model sign-up and `auth.uid()`; the grants and policies under test are real.
 */

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");

const AUTH_STUB_SQL = `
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

const USER_A = "00000000-0000-4000-8000-00000000000a";
const USER_B = "00000000-0000-4000-8000-00000000000b";

interface QueryOutcome {
  rows: Record<string, unknown>[];
  error?: string;
}

let db: PGlite;

/** Runs SQL as a Postgres role with the given JWT subject (or anonymously). Each call is its own transaction. */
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
  await db.exec(AUTH_STUB_SQL);
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0001_baseline.sql"), "utf8"));
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0002_profiles.sql"), "utf8"));
  // Sign-ups: the trigger should create a profile for each user.
  await db.exec(`insert into auth.users (id) values ('${USER_A}'), ('${USER_B}');`);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("profiles RLS", () => {
  it("creates a profile automatically on sign-up with the default locale", async () => {
    const result = await db.query<{ preferred_locale: string }>(
      "select preferred_locale from public.profiles where id = $1",
      [USER_A],
    );
    expect(result.rows).toEqual([{ preferred_locale: "en" }]);
  });

  it("denies anonymous visitors any read access", async () => {
    const outcome = await asRole("anon", null, "select id from public.profiles");
    expect(outcome.error).toMatch(/permission denied/);
  });

  it("lets a user read their own profile", async () => {
    const outcome = await asRole("authenticated", USER_A, "select id from public.profiles");
    expect(outcome.rows).toEqual([{ id: USER_A }]);
  });

  it("hides other users' profiles from a signed-in user", async () => {
    const outcome = await asRole(
      "authenticated",
      USER_A,
      "select id from public.profiles where id = $1",
      [USER_B],
    );
    expect(outcome.rows).toEqual([]);
  });

  it("lets a user update their own display name", async () => {
    const outcome = await asRole(
      "authenticated",
      USER_A,
      "update public.profiles set display_name = $1 where id = $2 returning display_name",
      ["Amina", USER_A],
    );
    expect(outcome.error).toBeUndefined();
    expect(outcome.rows).toEqual([{ display_name: "Amina" }]);
  });

  it("silently updates zero rows when a user targets another user's profile", async () => {
    const outcome = await asRole(
      "authenticated",
      USER_A,
      "update public.profiles set display_name = 'Mallory' where id = $1 returning id",
      [USER_B],
    );
    expect(outcome.rows).toEqual([]);
  });

  it("prevents changing the profile id to take over another row", async () => {
    const outcome = await asRole(
      "authenticated",
      USER_A,
      "update public.profiles set id = $1 where id = $2",
      [USER_B, USER_A],
    );
    expect(outcome.error).toMatch(/permission denied/);
  });

  it("prevents clients from inserting profiles directly", async () => {
    const outcome = await asRole(
      "authenticated",
      USER_A,
      "insert into public.profiles (id) values ($1)",
      [USER_A],
    );
    expect(outcome.error).toMatch(/permission denied/);
  });

  it("prevents clients from deleting profiles", async () => {
    const outcome = await asRole("authenticated", USER_A, "delete from public.profiles");
    expect(outcome.error).toMatch(/permission denied/);
  });

  it("has no role column that a client could change to self-promote", async () => {
    const outcome = await asRole(
      "authenticated",
      USER_A,
      "update public.profiles set role = 'admin' where id = $1",
      [USER_A],
    );
    expect(outcome.error).toMatch(/permission denied|does not exist/);
  });

  it("rejects an invalid username through the table constraint", async () => {
    const outcome = await asRole(
      "authenticated",
      USER_A,
      "update public.profiles set username = 'AB' where id = $1",
      [USER_A],
    );
    expect(outcome.error).toMatch(/violates check constraint/);
  });

  it("does not let clients execute the sign-up trigger function", async () => {
    const outcome = await asRole("authenticated", USER_A, "select public.handle_new_user()");
    expect(outcome.error).toMatch(/permission denied/);
  });
});
