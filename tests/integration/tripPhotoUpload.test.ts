import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Migration 0016 rules for direct browser uploads. Objects live in the private
 * bucket under "<trip_id>/"; a photo record may only point at an existing object
 * in its own trip's folder; and nobody but the owner of a live trip may write.
 */

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");
const OWNER = "00000000-0000-4000-8000-00000000000a";
const OTHER = "00000000-0000-4000-8000-00000000000b";
const OWN_TRIP = "00000000-0000-4000-8000-0000000000a1";
const OTHER_TRIP = "00000000-0000-4000-8000-0000000000a2";
const DELETED_TRIP = "00000000-0000-4000-8000-0000000000a3";
const OWN_ENTRY = "00000000-0000-4000-8000-0000000000b1";
const OTHER_ENTRY = "00000000-0000-4000-8000-0000000000b2";
const OWN_PHOTO = `${OWN_TRIP}/photo-1.jpg`;
const OTHER_PHOTO = `${OTHER_TRIP}/photo-2.jpg`;

const SETUP_SQL = `
  create schema if not exists auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif((nullif(current_setting('request.jwt.claims', true), '')::json) ->> 'sub', '')::uuid
  $$;
  create schema if not exists storage;
  create table storage.objects (
    id uuid primary key default gen_random_uuid(),
    bucket_id text not null,
    name text not null
  );
  alter table storage.objects enable row level security;
  do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  end $$;
  grant usage on schema public, auth, storage, extensions to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant select, insert, delete on storage.objects to authenticated;
`;

let db: PGlite;

type Caller = { role: "anon" | "authenticated"; sub: string | null };
const ANON: Caller = { role: "anon", sub: null };
const OWNER_CALLER: Caller = { role: "authenticated", sub: OWNER };
const OTHER_CALLER: Caller = { role: "authenticated", sub: OTHER };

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

const uploadTo = (caller: Caller, name: string, bucket = "private-media"): ReturnType<typeof run> =>
  run(caller, `insert into storage.objects (bucket_id, name) values ('${bucket}', '${name}') returning name`);

const recordPhoto = (caller: Caller, entryId: string, storagePath: string): ReturnType<typeof run> =>
  run(
    caller,
    `insert into public.trip_media (entry_id, storage_path, alt_text) values ('${entryId}', '${storagePath}', 'A photo') returning id`,
  );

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
    "0016_trip_photo_storage.sql",
  ]) {
    await db.exec(readFileSync(join(MIGRATIONS_DIR, file), "utf8"));
  }
  await db.exec(`
    insert into auth.users (id) values ('${OWNER}'), ('${OTHER}');
    insert into public.trips (id, owner_id, title, visibility) values
      ('${OWN_TRIP}', '${OWNER}', 'Hunza', 'private'),
      ('${OTHER_TRIP}', '${OTHER}', 'Swat', 'private');
    insert into public.trips (id, owner_id, title, visibility, deleted_at) values
      ('${DELETED_TRIP}', '${OWNER}', 'Old trip', 'private', now());
    insert into public.trip_entries (id, trip_id, position, title) values
      ('${OWN_ENTRY}', '${OWN_TRIP}', 0, 'Baltit'),
      ('${OTHER_ENTRY}', '${OTHER_TRIP}', 0, 'Mahodand');
    insert into storage.objects (bucket_id, name) values
      ('private-media', '${OWN_PHOTO}'),
      ('private-media', '${OTHER_PHOTO}');
  `);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("uploading objects to the private bucket", () => {
  it("lets the owner upload into their own trip folder", async () => {
    const result = await uploadTo(OWNER_CALLER, `${OWN_TRIP}/photo-3.jpg`);
    expect(result.error).toBeUndefined();
    expect(result.rows).toHaveLength(1);
  });

  it("refuses the owner an upload into another user's trip folder", async () => {
    const result = await uploadTo(OWNER_CALLER, `${OTHER_TRIP}/sneak.jpg`);
    expect(result.error).toMatch(/row-level security/);
  });

  it("refuses an upload to a folder that is not a trip id", async () => {
    const result = await uploadTo(OWNER_CALLER, "unsorted/photo.jpg");
    expect(result.error).toMatch(/row-level security/);
  });

  it("refuses anonymous visitors any upload", async () => {
    const result = await uploadTo(ANON, `${OWN_TRIP}/anon.jpg`);
    expect(result.error).toMatch(/row-level security|permission denied/);
  });

  it("refuses another signed-in user an upload into the owner's folder", async () => {
    const result = await uploadTo(OTHER_CALLER, `${OWN_TRIP}/intruder.jpg`);
    expect(result.error).toMatch(/row-level security/);
  });

  it("refuses an upload into a deleted trip's folder", async () => {
    const result = await uploadTo(OWNER_CALLER, `${DELETED_TRIP}/late.jpg`);
    expect(result.error).toMatch(/row-level security/);
  });

  it("refuses an upload to another bucket", async () => {
    const result = await uploadTo(OWNER_CALLER, `${OWN_TRIP}/public.jpg`, "public-media");
    expect(result.error).toMatch(/row-level security/);
  });
});

describe("listing private objects", () => {
  it("shows each user only the objects in their own trip folders", async () => {
    const owner = await run(OWNER_CALLER, "select name from storage.objects order by name");
    const names = owner.rows.map((row) => row.name);
    expect(names).toContain(OWN_PHOTO);
    expect(names).not.toContain(OTHER_PHOTO);

    const other = await run(OTHER_CALLER, "select name from storage.objects order by name");
    expect(other.rows.map((row) => row.name)).toEqual([OTHER_PHOTO]);
  });
});

describe("recording a photo against an uploaded object", () => {
  it("lets the owner attach an uploaded object in their own trip", async () => {
    const result = await recordPhoto(OWNER_CALLER, OWN_ENTRY, OWN_PHOTO);
    expect(result.error).toBeUndefined();
    expect(result.rows).toHaveLength(1);
  });

  it("refuses a photo record pointing at another trip's object", async () => {
    const result = await recordPhoto(OWNER_CALLER, OWN_ENTRY, OTHER_PHOTO);
    expect(result.error).toMatch(/row-level security/);
  });

  it("refuses a photo record for an object that was never uploaded", async () => {
    const result = await recordPhoto(OWNER_CALLER, OWN_ENTRY, `${OWN_TRIP}/never-uploaded.jpg`);
    expect(result.error).toMatch(/row-level security/);
  });

  it("refuses another user attaching a photo to the owner's entry", async () => {
    const result = await recordPhoto(OTHER_CALLER, OWN_ENTRY, OWN_PHOTO);
    expect(result.error).toMatch(/row-level security/);
  });

  it("refuses a photo record on a deleted trip", async () => {
    await db.exec(`
      insert into public.trip_entries (id, trip_id, position, title)
        values ('00000000-0000-4000-8000-0000000000b3', '${DELETED_TRIP}', 0, 'Gone');
      insert into storage.objects (bucket_id, name) values ('private-media', '${DELETED_TRIP}/gone.jpg');
    `);
    const result = await recordPhoto(OWNER_CALLER, "00000000-0000-4000-8000-0000000000b3", `${DELETED_TRIP}/gone.jpg`);
    expect(result.error).toMatch(/row-level security/);
  });
});
