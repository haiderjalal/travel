import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");
const OWNER = "00000000-0000-4000-8000-00000000000a";
const OTHER = "00000000-0000-4000-8000-00000000000b";
const TRIP = "00000000-0000-4000-8000-0000000000a1";
const OTHER_TRIP = "00000000-0000-4000-8000-0000000000a2";
const TOKEN = "55555555555555555555555555555555";

const SETUP_SQL = `
  create schema if not exists auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif((nullif(current_setting('request.jwt.claims', true), '')::json) ->> 'sub', '')::uuid
  $$;
  do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  end $$;
  grant usage on schema public to anon, authenticated;
  grant usage on schema auth to anon, authenticated;
  grant usage on schema extensions to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`;

let db: PGlite;

async function asUser(role: "anon" | "authenticated", sub: string | null, sql: string): Promise<{ rows: Record<string, unknown>[]; error?: string }> {
  const claims = sub === null ? {} : { sub };
  try {
    const rows = await db.transaction(async (tx) => {
      await tx.exec(`set local role ${role}`);
      await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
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
  await db.exec(SETUP_SQL);
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0001_baseline.sql"), "utf8"));
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0002_profiles.sql"), "utf8"));
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0013_trips.sql"), "utf8"));
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0014_trip_public_access.sql"), "utf8"));
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0015_trip_soft_delete.sql"), "utf8"));
  await db.exec(`
    insert into auth.users (id) values ('${OWNER}'), ('${OTHER}');
    insert into public.trips (id, owner_id, title, visibility, share_token) values
      ('${TRIP}', '${OWNER}', 'Hunza', 'public', '${TOKEN}'),
      ('${OTHER_TRIP}', '${OTHER}', 'Swat', 'private', '66666666666666666666666666666666');
    insert into public.trip_entries (trip_id, position, title, location)
      values ('${TRIP}', 0, 'Baltit Fort', 'SRID=4326;POINT(74.66 36.32)');
  `);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

const softDelete = (sub: string | null, tripId: string): ReturnType<typeof asUser> =>
  asUser("authenticated", sub, `select public.soft_delete_trip('${tripId}') as deleted`);

describe("trip soft delete", () => {
  it("lets the owner delete their trip", async () => {
    const result = await softDelete(OWNER, TRIP);
    expect(result.rows[0]?.deleted).toBe(true);
  });

  it("removes the trip from the owner's own list", async () => {
    const result = await asUser("authenticated", OWNER, "select id from public.trips");
    expect(result.rows.map((row) => row.id)).not.toContain(TRIP);
  });

  it("hides the deleted trip's entries from everyone", async () => {
    const result = await asUser("authenticated", OWNER, "select title from public.trip_entries");
    expect(result.rows).toEqual([]);
    const anon = await asUser("anon", null, "select title from public.trip_entries");
    expect(anon.rows).toEqual([]);
  });

  it("stops the share link from opening the deleted trip", async () => {
    const result = await asUser("anon", null, `select public.get_shared_trip('${TOKEN}') as trip`);
    expect(result.rows[0]?.trip).toBeNull();
  });

  it("returns false when the trip is already deleted", async () => {
    const result = await softDelete(OWNER, TRIP);
    expect(result.rows[0]?.deleted).toBe(false);
  });

  it("does not delete another user's trip", async () => {
    const result = await softDelete(OWNER, OTHER_TRIP);
    expect(result.rows[0]?.deleted).toBe(false);
    const stillThere = await db.query<{ deleted_at: unknown }>(
      "select deleted_at from public.trips where id = $1",
      [OTHER_TRIP],
    );
    expect(stillThere.rows[0]?.deleted_at).toBeNull();
  });

  it("refuses anonymous visitors the right to call the function", async () => {
    const result = await asUser("anon", null, `select public.soft_delete_trip('${OTHER_TRIP}')`);
    expect(result.error).toMatch(/permission denied/);
  });
});
