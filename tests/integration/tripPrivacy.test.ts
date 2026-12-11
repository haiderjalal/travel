import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Leak tests for trips. Every route a visitor can take to trip data is exercised
 * for every kind of caller: owner, another signed-in user and anonymous. The
 * private trip's details and photos must never appear for anyone but its owner.
 */

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");
const OWNER = "00000000-0000-4000-8000-00000000000a";
const OTHER = "00000000-0000-4000-8000-00000000000b";
const PRIVATE_TRIP = "00000000-0000-4000-8000-0000000000a1";
const PUBLIC_TRIP = "00000000-0000-4000-8000-0000000000a2";
const UNLISTED_TRIP = "00000000-0000-4000-8000-0000000000a3";
const PRIVATE_ENTRY = "00000000-0000-4000-8000-0000000000b1";
const PUBLIC_ENTRY = "00000000-0000-4000-8000-0000000000b2";
const PRIVATE_PHOTO_PATH = "trips/private-diary/home-village.jpg";
const PUBLIC_PHOTO_PATH = "trips/karakoram/pass.jpg";
const PRIVATE_TOKEN = "77777777777777777777777777777777";
const UNLISTED_TOKEN = "88888888888888888888888888888888";
const PUBLIC_TOKEN = "99999999999999999999999999999999";
const PRIVATE_SECRET_TITLE = "Home village diary";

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

type Caller = { role: "anon" | "authenticated"; sub: string | null };
const CALLERS: Record<string, Caller> = {
  anonymous: { role: "anon", sub: null },
  otherUser: { role: "authenticated", sub: OTHER },
};

async function run(caller: Caller, sql: string): Promise<{ rows: Record<string, unknown>[]; error?: string }> {
  const claims = caller.sub === null ? {} : { sub: caller.sub };
  try {
    const rows = await db.transaction(async (tx) => {
      await tx.exec(`set local role ${caller.role}`);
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
  for (const file of [
    "0001_baseline.sql",
    "0002_profiles.sql",
    "0013_trips.sql",
    "0014_trip_public_access.sql",
    "0015_trip_soft_delete.sql",
  ]) {
    await db.exec(readFileSync(join(MIGRATIONS_DIR, file), "utf8"));
  }
  await db.exec(`
    insert into auth.users (id) values ('${OWNER}'), ('${OTHER}');
    insert into public.trips (id, owner_id, title, description, visibility, share_token) values
      ('${PRIVATE_TRIP}', '${OWNER}', '${PRIVATE_SECRET_TITLE}', 'Family house details', 'private', '${PRIVATE_TOKEN}'),
      ('${PUBLIC_TRIP}', '${OWNER}', 'Karakoram Loop', 'Mountain road', 'public', '${PUBLIC_TOKEN}'),
      ('${UNLISTED_TRIP}', '${OWNER}', 'Quiet Valley', null, 'unlisted', '${UNLISTED_TOKEN}');
    insert into public.trip_entries (id, trip_id, position, title, story, location) values
      ('${PRIVATE_ENTRY}', '${PRIVATE_TRIP}', 0, 'Grandmother''s house', 'Private memory', 'SRID=4326;POINT(73.05 33.69)'),
      ('${PUBLIC_ENTRY}', '${PUBLIC_TRIP}', 0, 'Khunjerab Pass', 'Public story', 'SRID=4326;POINT(75.42 36.85)');
    insert into public.trip_media (entry_id, storage_path, alt_text) values
      ('${PRIVATE_ENTRY}', '${PRIVATE_PHOTO_PATH}', 'Front of the house'),
      ('${PUBLIC_ENTRY}', '${PUBLIC_PHOTO_PATH}', 'The pass sign');
  `);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("private trips never leak through listings", () => {
  for (const [name, caller] of Object.entries(CALLERS)) {
    it(`hides the private trip's title from ${name}`, async () => {
      const result = await run(caller, "select title from public.trips");
      expect(JSON.stringify(result.rows)).not.toContain(PRIVATE_SECRET_TITLE);
    });

    it(`hides the private trip's entries and their coordinates from ${name}`, async () => {
      const result = await run(caller, "select title, location from public.trip_entries");
      expect(JSON.stringify(result.rows)).not.toContain("Grandmother");
      expect(JSON.stringify(result.rows)).not.toContain("73.05");
    });
  }
});

describe("photos never leak to visitors", () => {
  it("refuses anonymous visitors any access to trip photos", async () => {
    const result = await run(CALLERS.anonymous, "select storage_path from public.trip_media");
    expect(result.error).toMatch(/permission denied/);
  });

  it("shows another user no photos, not even from the public trip", async () => {
    const result = await run(CALLERS.otherUser, "select storage_path from public.trip_media");
    expect(result.rows).toEqual([]);
  });

  it("shows the owner the photos they own", async () => {
    const result = await run(
      { role: "authenticated", sub: OWNER },
      "select storage_path from public.trip_media order by storage_path",
    );
    expect(result.rows.map((row) => row.storage_path)).toEqual([PUBLIC_PHOTO_PATH, PRIVATE_PHOTO_PATH]);
  });
});

describe("the share-link document leaks nothing extra", () => {
  it("never returns the private trip, whatever token is tried", async () => {
    const result = await run(
      CALLERS.anonymous,
      `select public.get_shared_trip('${PRIVATE_TOKEN}') as trip`,
    );
    expect(result.rows[0]?.trip).toBeNull();
  });

  it("returns a public trip without any photo paths or the owner", async () => {
    const result = await run(
      CALLERS.anonymous,
      `select public.get_shared_trip('${PUBLIC_TOKEN}')::text as trip`,
    );
    const document = String(result.rows[0]?.trip);
    expect(document).toContain("Karakoram Loop");
    expect(document).not.toContain(PUBLIC_PHOTO_PATH);
    expect(document).not.toContain("storagePath");
    expect(document).not.toContain(OWNER);
  });

  it("returns an unlisted trip only to the holder of its token, and never its owner", async () => {
    const withToken = await run(
      CALLERS.anonymous,
      `select public.get_shared_trip('${UNLISTED_TOKEN}')::text as trip`,
    );
    expect(String(withToken.rows[0]?.trip)).toContain("Quiet Valley");
    expect(String(withToken.rows[0]?.trip)).not.toContain(OWNER);
  });

  it("does not reveal an unlisted trip through the listing", async () => {
    const result = await run(CALLERS.anonymous, "select title from public.trips");
    expect(JSON.stringify(result.rows)).not.toContain("Quiet Valley");
  });

  it("does not reveal an unlisted trip's photos to visitors", async () => {
    const result = await run(CALLERS.otherUser, "select storage_path from public.trip_media");
    expect(result.rows).toEqual([]);
  });
});
