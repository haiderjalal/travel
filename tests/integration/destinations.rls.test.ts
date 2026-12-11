import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Runs the destinations migration on in-process PostgreSQL. Covers public
 * visibility, write denial, publish rules and the spatial indexes.
 */

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");
const HUNZA_POINT = "SRID=4326;POINT(74.6553 36.3167)";

let db: PGlite;

async function asAnon(sql: string, params: unknown[] = []): Promise<{ rows: Record<string, unknown>[]; error?: string }> {
  try {
    const rows = await db.transaction(async (tx) => {
      await tx.exec("set local role anon");
      return (await tx.query<Record<string, unknown>>(sql, params)).rows;
    });
    return { rows };
  } catch (error) {
    return { rows: [], error: error instanceof Error ? error.message : String(error) };
  }
}

beforeAll(async () => {
  db = await PGlite.create({ extensions: { postgis } });
  await db.exec("create schema if not exists extensions;");
  await db.exec(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
    end $$;
    grant usage on schema public to anon, authenticated;
  `);
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0001_baseline.sql"), "utf8"));
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0006_destinations.sql"), "utf8"));
  await db.exec(`
    insert into public.regions (id, slug, name_en, region_type)
      values ('00000000-0000-4000-8000-0000000000e1', 'gilgit-baltistan', 'Gilgit-Baltistan', 'province');
  `);
  await db.exec(`
    insert into public.destinations (id, region_id, slug, name_en, location, status, published_at)
    values
      ('00000000-0000-4000-8000-0000000000d1', (select id from public.regions limit 1), 'hunza', 'Hunza', '${HUNZA_POINT}', 'published', now()),
      ('00000000-0000-4000-8000-0000000000d2', (select id from public.regions limit 1), 'secret-valley', 'Secret Valley', '${HUNZA_POINT}', 'draft', null);
    insert into public.attractions (destination_id, name_en, category, location)
      values ('00000000-0000-4000-8000-0000000000d2', 'Hidden lake', 'nature', '${HUNZA_POINT}');
    insert into public.destination_media (destination_id, storage_path, alt_en, licence)
      values ('00000000-0000-4000-8000-0000000000d2', 'destinations/draft.jpg', 'Draft view', 'CC-BY-4.0');
  `);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("public destination visibility", () => {
  it("shows anonymous visitors published destinations only", async () => {
    const outcome = await asAnon("select slug from public.destinations order by slug");
    expect(outcome.rows).toEqual([{ slug: "hunza" }]);
  });

  it("hides attractions and media that belong to an unpublished destination", async () => {
    const attractions = await asAnon("select name_en from public.attractions");
    const media = await asAnon("select storage_path from public.destination_media");
    expect(attractions.rows).toEqual([]);
    expect(media.rows).toEqual([]);
  });

  it("lets anonymous visitors read regions", async () => {
    const outcome = await asAnon("select slug from public.regions");
    expect(outcome.rows).toEqual([{ slug: "gilgit-baltistan" }]);
  });

  it("denies anonymous writes", async () => {
    const outcome = await asAnon(
      "insert into public.destinations (region_id, slug, name_en, location) select id, 'spam', 'Spam', $1 from public.regions",
      [HUNZA_POINT],
    );
    expect(outcome.error).toMatch(/permission denied/);
  });
});

describe("destination rules", () => {
  it("rejects a published destination without a publish timestamp", async () => {
    await expect(
      db.query(
        "insert into public.destinations (region_id, slug, name_en, location, status) select id, 'no-date', 'No date', $1, 'published' from public.regions",
        [HUNZA_POINT],
      ),
    ).rejects.toThrow(/destinations_published_has_timestamp/);
  });

  it("rejects slugs that are not lowercase URL segments", async () => {
    await expect(
      db.query(
        "insert into public.destinations (region_id, slug, name_en, location) select id, 'Bad Slug', 'Bad', $1 from public.regions",
        [HUNZA_POINT],
      ),
    ).rejects.toThrow(/violates check constraint/);
  });

  it("requires a licence on every destination image", async () => {
    await expect(
      db.query(
        "insert into public.destination_media (destination_id, storage_path, alt_en, licence) values ('00000000-0000-4000-8000-0000000000d1', 'x.jpg', 'Alt', '')",
      ),
    ).rejects.toThrow(/violates check constraint/);
  });

  it("requires non-empty alt text on destination images", async () => {
    await expect(
      db.query(
        "insert into public.destination_media (destination_id, storage_path, alt_en, licence) values ('00000000-0000-4000-8000-0000000000d1', 'y.jpg', '', 'CC0')",
      ),
    ).rejects.toThrow(/violates check constraint/);
  });

  it("creates GiST indexes on the location columns", async () => {
    const result = await db.query<{ indexdef: string }>(
      "select indexdef from pg_indexes where schemaname = 'public' and indexdef ilike '%using gist%' order by indexname",
    );
    expect(result.rows.length).toBeGreaterThanOrEqual(2);
  });
});
