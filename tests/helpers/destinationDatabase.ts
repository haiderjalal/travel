import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");

/**
 * In-process PostgreSQL with PostGIS, the anon/authenticated/service_role roles
 * and the given migration files applied in order. Supabase provides these roles
 * in production; tests create them so grants can be checked.
 */
export async function createDestinationDatabase(migrationFiles: readonly string[]): Promise<PGlite> {
  const db = await PGlite.create({ extensions: { postgis } });
  await db.exec("create schema if not exists extensions;");
  await db.exec(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
      if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
    end $$;
    grant usage on schema public to anon, authenticated;
  `);
  for (const file of migrationFiles) {
    await db.exec(readFileSync(join(MIGRATIONS_DIR, file), "utf8"));
  }
  return db;
}
