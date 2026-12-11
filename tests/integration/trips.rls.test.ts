import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Row-level security and sharing for trips, entries and entry photos on
 * in-process PostgreSQL. Supabase's auth schema and roles are stubbed.
 */

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");
const OWNER = "00000000-0000-4000-8000-00000000000a";
const OTHER = "00000000-0000-4000-8000-00000000000b";
const PUBLIC_TRIP = "00000000-0000-4000-8000-0000000000a1";
const PRIVATE_TRIP = "00000000-0000-4000-8000-0000000000a2";
const UNLISTED_TRIP = "00000000-0000-4000-8000-0000000000a3";
const DELETED_TRIP = "00000000-0000-4000-8000-0000000000a4";
const PUBLIC_ENTRY = "00000000-0000-4000-8000-0000000000b1";
const PRIVATE_ENTRY = "00000000-0000-4000-8000-0000000000b2";
const PRIVATE_TOKEN = "11111111111111111111111111111111";
const UNLISTED_TOKEN = "22222222222222222222222222222222";
const DELETED_TOKEN = "33333333333333333333333333333333";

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
  -- Supabase grants these by default; PostGIS coordinate functions live here.
  grant usage on schema extensions to anon, authenticated;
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

const titlesFor = async (role: "anon" | "authenticated", sub: string | null): Promise<unknown[]> =>
  (await asUser(role, sub, "select title from public.trips order by title")).rows.map((row) => row.title);

beforeAll(async () => {
  db = await PGlite.create({ extensions: { postgis } });
  await db.exec("create schema if not exists extensions;");
  await db.exec(SETUP_SQL);
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0001_baseline.sql"), "utf8"));
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0002_profiles.sql"), "utf8"));
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0013_trips.sql"), "utf8"));
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0014_trip_public_access.sql"), "utf8"));
  await db.exec(`insert into auth.users (id) values ('${OWNER}'), ('${OTHER}');`);
  await db.exec(`
    insert into public.trips (id, owner_id, title, visibility) values
      ('${PUBLIC_TRIP}', '${OWNER}', 'Karakoram Loop', 'public'),
      ('${PRIVATE_TRIP}', '${OWNER}', 'Private Diary', 'private'),
      ('${DELETED_TRIP}', '${OWNER}', 'Removed Route', 'public');
    update public.trips set share_token = '${PRIVATE_TOKEN}' where id = '${PRIVATE_TRIP}';
    update public.trips set share_token = '${DELETED_TOKEN}', deleted_at = now() where id = '${DELETED_TRIP}';
    insert into public.trips (id, owner_id, title, visibility, share_token) values
      ('${UNLISTED_TRIP}', '${OWNER}', 'Unlisted Route', 'unlisted', '${UNLISTED_TOKEN}');
    insert into public.trip_entries (id, trip_id, position, title, activity, location) values
      ('${PUBLIC_ENTRY}', '${PUBLIC_TRIP}', 0, 'Khunjerab Pass', 'driving', 'SRID=4326;POINT(75.42 36.85)'),
      ('${PRIVATE_ENTRY}', '${PRIVATE_TRIP}', 0, 'Home town', null, 'SRID=4326;POINT(73.05 33.69)');
  `);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("trip visibility by listing", () => {
  it("lets the owner read their own trips, including private and unlisted ones", async () => {
    expect(await titlesFor("authenticated", OWNER)).toEqual(["Karakoram Loop", "Private Diary", "Unlisted Route"]);
  });

  it("shows another signed-in user only the public trip", async () => {
    expect(await titlesFor("authenticated", OTHER)).toEqual(["Karakoram Loop"]);
  });

  it("shows anonymous visitors only the public trip", async () => {
    expect(await titlesFor("anon", null)).toEqual(["Karakoram Loop"]);
  });

  it("never lists an unlisted trip, even to its owner's public view", async () => {
    expect(await titlesFor("anon", null)).not.toContain("Unlisted Route");
    expect(await titlesFor("authenticated", OTHER)).not.toContain("Unlisted Route");
  });

  it("hides a soft-deleted public trip from everyone", async () => {
    expect(await titlesFor("anon", null)).not.toContain("Removed Route");
    expect(await titlesFor("authenticated", OWNER)).not.toContain("Removed Route");
  });

  it("gives anonymous visitors public entries with exact coordinates", async () => {
    const result = await asUser(
      "anon",
      null,
      "select title, extensions.st_y(location::extensions.geometry) as latitude from public.trip_entries",
    );
    expect(result.error).toBeUndefined();
    expect(result.rows).toEqual([{ title: "Khunjerab Pass", latitude: 36.85 }]);
  });

  it("hides entries of private trips from other users", async () => {
    const result = await asUser("authenticated", OTHER, "select title from public.trip_entries");
    expect(result.rows.map((row) => row.title)).toEqual(["Khunjerab Pass"]);
  });
});

describe("trip write access", () => {
  it("refuses anonymous visitors any write to trips", async () => {
    const result = await asUser("anon", null, `insert into public.trips (owner_id, title) values ('${OTHER}', 'x')`);
    expect(result.error).toMatch(/permission denied/);
  });

  it("does not let another user add an entry to someone else's trip", async () => {
    const result = await asUser(
      "authenticated",
      OTHER,
      `insert into public.trip_entries (trip_id, position, title) values ('${PUBLIC_TRIP}', 1, 'Intruder') returning id`,
    );
    expect(result.error).toMatch(/row-level security/);
  });

  it("does not let the owner hand a trip to another user", async () => {
    const result = await asUser(
      "authenticated",
      OWNER,
      `update public.trips set owner_id = '${OTHER}' where id = '${PUBLIC_TRIP}'`,
    );
    expect(result.error).toMatch(/row-level security/);
  });
});

describe("shared trip access by token", () => {
  it("returns an unlisted trip and its entries to anyone holding the token", async () => {
    const result = await asUser("anon", null, `select public.get_shared_trip('${UNLISTED_TOKEN}') as trip`);
    const trip = result.rows[0]?.trip as { title: string; entries: unknown[] } | null;
    expect(trip?.title).toBe("Unlisted Route");
    expect(trip?.entries).toEqual([]);
  });

  it("returns public trips with exact coordinates through the token route", async () => {
    await db.exec(`update public.trips set share_token = '44444444444444444444444444444444' where id = '${PUBLIC_TRIP}'`);
    const result = await asUser("anon", null, `select public.get_shared_trip('44444444444444444444444444444444') as trip`);
    const trip = result.rows[0]?.trip as { entries: { latitude: number; longitude: number }[] } | null;
    expect(trip?.entries[0]?.latitude).toBeCloseTo(36.85, 4);
    expect(trip?.entries[0]?.longitude).toBeCloseTo(75.42, 4);
  });

  it("never returns the owner in the shared document", async () => {
    const result = await asUser("anon", null, `select public.get_shared_trip('${UNLISTED_TOKEN}') as trip`);
    expect(JSON.stringify(result.rows[0]?.trip)).not.toContain(OWNER);
  });

  it("returns nothing for a private trip's token", async () => {
    const result = await asUser("anon", null, `select public.get_shared_trip('${PRIVATE_TOKEN}') as trip`);
    expect(result.rows[0]?.trip).toBeNull();
  });

  it("returns nothing for a soft-deleted trip's token", async () => {
    const result = await asUser("anon", null, `select public.get_shared_trip('${DELETED_TOKEN}') as trip`);
    expect(result.rows[0]?.trip).toBeNull();
  });

  it("returns nothing for an unknown token", async () => {
    const result = await asUser("anon", null, "select public.get_shared_trip('does-not-exist') as trip");
    expect(result.rows[0]?.trip).toBeNull();
  });
});

describe("trip integrity", () => {
  it("gives every trip a random share token", async () => {
    const result = await db.query<{ share_token: string }>(
      "select share_token from public.trips where id = $1",
      [PUBLIC_TRIP],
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
      db.exec(`insert into public.trip_entries (trip_id, position, title) values ('${PUBLIC_TRIP}', 0, 'Duplicate')`),
    ).rejects.toThrow(/trip_entries_position_unique/);
  });

  it("requires alt text on entry photos", async () => {
    await expect(
      db.exec(`insert into public.trip_media (entry_id, storage_path, alt_text)
        values ('${PUBLIC_ENTRY}', 'trips/karakoram/one.jpg', '')`),
    ).rejects.toThrow(/alt_text/);
  });
});
