import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Row-level security for trips, entries and entry photos on in-process PostgreSQL.
 * Supabase's auth schema and roles are stubbed.
 */

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");
const OWNER = "00000000-0000-4000-8000-00000000000a";
const OTHER = "00000000-0000-4000-8000-00000000000b";
const OWNER_TRIP = "00000000-0000-4000-8000-0000000000a1";
const OWNER_ENTRY = "00000000-0000-4000-8000-0000000000b1";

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
  grant execute on function auth.uid() to anon, authenticated;
`;

let db: PGlite;

interface Outcome {
  rows: Record<string, unknown>[];
  error?: string;
}

async function asUser(role: "anon" | "authenticated", sub: string | null, sql: string): Promise<Outcome> {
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
  await db.exec(`insert into auth.users (id) values ('${OWNER}'), ('${OTHER}');`);
  await db.exec(`
    insert into public.trips (id, owner_id, title, visibility)
      values ('${OWNER_TRIP}', '${OWNER}', 'Karakoram Loop', 'public');
    insert into public.trip_entries (id, trip_id, position, title, location)
      values ('${OWNER_ENTRY}', '${OWNER_TRIP}', 0, 'Khunjerab Pass', 'SRID=4326;POINT(75.42 36.85)');
  `);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("trip ownership", () => {
  it("lets the owner read their own trip", async () => {
    const result = await asUser("authenticated", OWNER, "select title from public.trips");
    expect(result.rows.map((row) => row.title)).toEqual(["Karakoram Loop"]);
  });

  it("hides the trip from another signed-in user, even though it is public", async () => {
    const result = await asUser("authenticated", OTHER, "select id from public.trips");
    expect(result.rows).toEqual([]);
  });

  it("hides the trip and its entries from anonymous visitors", async () => {
    const trips = await asUser("anon", null, "select id from public.trips");
    const entries = await asUser("anon", null, "select id from public.trip_entries");
    expect(trips.error).toMatch(/permission denied/);
    expect(entries.error).toMatch(/permission denied/);
  });

  it("does not let another user add an entry to someone else's trip", async () => {
    const result = await asUser(
      "authenticated",
      OTHER,
      `insert into public.trip_entries (trip_id, position, title)
       values ('${OWNER_TRIP}', 1, 'Intruder')
       returning id`,
    );
    expect(result.error).toMatch(/row-level security/);
  });

  it("does not let another user read entry locations", async () => {
    const result = await asUser("authenticated", OTHER, "select title, location from public.trip_entries");
    expect(result.rows).toEqual([]);
  });

  it("does not let the owner hand a trip to another user", async () => {
    const result = await asUser(
      "authenticated",
      OWNER,
      `update public.trips set owner_id = '${OTHER}' where id = '${OWNER_TRIP}'`,
    );
    expect(result.error).toMatch(/row-level security/);
  });

  it("hides soft-deleted trips from the owner", async () => {
    await db.exec(`insert into public.trips (id, owner_id, title, deleted_at)
      values ('00000000-0000-4000-8000-0000000000a2', '${OWNER}', 'Old draft', now())`);
    const result = await asUser("authenticated", OWNER, "select title from public.trips where title = 'Old draft'");
    expect(result.rows).toEqual([]);
  });
});

describe("trip integrity", () => {
  it("gives every trip a random share token", async () => {
    const result = await db.query<{ share_token: string }>(
      "select share_token from public.trips where id = $1",
      [OWNER_TRIP],
    );
    expect(result.rows[0]?.share_token).toMatch(/^[0-9a-f]{32}$/);
  });

  it("rejects an end date before the start date", async () => {
    await expect(
      db.exec(`insert into public.trips (owner_id, title, start_date, end_date)
        values ('${OWNER}', 'Backwards', '2026-06-10', '2026-06-01')`),
    ).rejects.toThrow(/trips_dates_in_order/);
  });

  it("keeps entry positions unique within a trip", async () => {
    await expect(
      db.exec(`insert into public.trip_entries (trip_id, position, title)
        values ('${OWNER_TRIP}', 0, 'Duplicate position')`),
    ).rejects.toThrow(/trip_entries_position_unique/);
  });

  it("requires alt text on entry photos", async () => {
    await expect(
      db.exec(`insert into public.trip_media (entry_id, storage_path, alt_text)
        values ('${OWNER_ENTRY}', 'trips/karakoram/one.jpg', '')`),
    ).rejects.toThrow(/alt_text/);
  });
});
