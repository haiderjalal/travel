import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");
const OWNER = "00000000-0000-4000-8000-00000000000a";
const OTHER = "00000000-0000-4000-8000-00000000000b";
const LIVE_TRIP = "00000000-0000-4000-8000-0000000000a1";
const DELETED_TRIP = "00000000-0000-4000-8000-0000000000a2";
const OTHER_TRIP = "00000000-0000-4000-8000-0000000000a3";
const ENTRY = "00000000-0000-4000-8000-0000000000b1";
const TOKEN = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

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
  grant usage on schema public, auth, extensions to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`;

let db: PGlite;

async function run(role: "anon" | "authenticated", sub: string | null, sql: string): Promise<{ rows: Record<string, unknown>[]; error?: string }> {
  try {
    const rows = await db.transaction(async (tx) => {
      await tx.exec(`set local role ${role}`);
      await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(sub === null ? {} : { sub })]);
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
  for (const file of ["0001_baseline.sql", "0002_profiles.sql", "0013_trips.sql", "0017_trip_export.sql"]) {
    await db.exec(readFileSync(join(MIGRATIONS_DIR, file), "utf8"));
  }
  await db.exec(`
    insert into auth.users (id) values ('${OWNER}'), ('${OTHER}');
    insert into public.trips (id, owner_id, title, description, visibility, share_token, start_date, end_date) values
      ('${LIVE_TRIP}', '${OWNER}', 'Hunza', 'Spring loop', 'unlisted', '${TOKEN}', '2026-04-01', '2026-04-08'),
      ('${OTHER_TRIP}', '${OTHER}', 'Swat', null, 'private', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', null, null);
    insert into public.trips (id, owner_id, title, visibility, deleted_at) values
      ('${DELETED_TRIP}', '${OWNER}', 'Old trip', 'private', now());
    insert into public.trip_entries (id, trip_id, position, title, story, activity, occurred_at, location) values
      ('${ENTRY}', '${LIVE_TRIP}', 0, 'Baltit Fort', 'Morning walk', 'Sightseeing', '2026-04-02T06:30:00Z', 'SRID=4326;POINT(74.66 36.32)');
    insert into public.trip_media (entry_id, storage_path, alt_text, sort_order) values
      ('${ENTRY}', '${LIVE_TRIP}/fort.jpg', 'The fort wall', 0);
  `);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("trip export", () => {
  it("includes the owner's live trips with their entries, coordinates and photo references", async () => {
    const result = await run("authenticated", OWNER, "select public.export_own_trips() as trips");
    const trips = result.rows[0]?.trips as Array<Record<string, unknown>>;

    expect(trips).toHaveLength(1);
    expect(trips[0]).toMatchObject({ id: LIVE_TRIP, title: "Hunza", visibility: "unlisted" });

    const entries = trips[0]?.entries as Array<Record<string, unknown>>;
    expect(entries[0]).toMatchObject({
      title: "Baltit Fort",
      story: "Morning walk",
      activity: "Sightseeing",
      latitude: 36.32,
      longitude: 74.66,
    });
    expect(entries[0]?.photos).toEqual([{ storagePath: `${LIVE_TRIP}/fort.jpg`, altText: "The fort wall", sortOrder: 0 }]);
  });

  it("never includes the share token, the owner id or the database id of the trip's owner", async () => {
    const result = await run("authenticated", OWNER, "select public.export_own_trips()::text as trips");
    const document = String(result.rows[0]?.trips);
    expect(document).not.toContain(TOKEN);
    expect(document).not.toContain("shareToken");
    expect(document).not.toContain(OWNER);
  });

  it("leaves out trips the owner has deleted", async () => {
    const result = await run("authenticated", OWNER, "select public.export_own_trips()::text as trips");
    expect(String(result.rows[0]?.trips)).not.toContain("Old trip");
  });

  it("gives another user only their own trips, never the owner's", async () => {
    const result = await run("authenticated", OTHER, "select public.export_own_trips()::text as trips");
    const document = String(result.rows[0]?.trips);
    expect(document).toContain("Swat");
    expect(document).not.toContain("Hunza");
    expect(document).not.toContain("Baltit Fort");
  });

  it("returns an empty list when the signed-in user has no trips", async () => {
    const result = await run("authenticated", "00000000-0000-4000-8000-0000000000cc", "select public.export_own_trips() as trips");
    expect(result.rows[0]?.trips).toEqual([]);
  });

  it("refuses anonymous visitors the export", async () => {
    const result = await run("anon", null, "select public.export_own_trips()");
    expect(result.error).toMatch(/permission denied/);
  });
});
