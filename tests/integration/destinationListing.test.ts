import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createDestinationRepository } from "@/lib/destinations/destinationRepository";
import { destinationListQuerySchema } from "@/lib/destinations/listQuery";
import { createDestinationDatabase } from "../helpers/destinationDatabase";
import { createPgliteRpc } from "../helpers/pgliteRpc";

const POINT = "SRID=4326;POINT(74.6553 36.3167)";

let db: PGlite;

beforeAll(async () => {
  db = await createDestinationDatabase([
    "0001_baseline.sql",
    "0006_destinations.sql",
    "0008_destination_functions.sql",
  ]);
  await db.exec(`
    insert into public.regions (id, slug, name_en, region_type) values
      ('00000000-0000-4000-8000-0000000000e1', 'gilgit-baltistan', 'Gilgit-Baltistan', 'province'),
      ('00000000-0000-4000-8000-0000000000e2', 'punjab', 'Punjab', 'province');
  `);
  const names = [
    ["hunza", "Hunza", "gilgit-baltistan", "published"],
    ["skardu", "Skardu", "gilgit-baltistan", "published"],
    ["naran", "Naran", "punjab", "published"],
    ["murree", "Murree", "punjab", "published"],
    ["fairy-meadows", "Fairy Meadows", "gilgit-baltistan", "published"],
    ["hidden-valley", "Hidden Valley", "gilgit-baltistan", "draft"],
    ["discount-100", "100% Discount Peak", "punjab", "published"],
    ["old-fort", "Old Fort", "punjab", "archived"],
  ] as const;
  for (const [slug, name, region, status] of names) {
    await db.query(
      `insert into public.destinations (region_id, slug, name_en, location, status, published_at)
       select id, $1, $2, $3, $4, case when $4 = 'published' then now() end
       from public.regions where slug = $5`,
      [slug, name, POINT, status, region],
    );
  }
}, 120_000);

afterAll(async () => {
  await db?.close();
});

const repository = (): ReturnType<typeof createDestinationRepository> =>
  createDestinationRepository(createPgliteRpc(db));

describe("destination listing", () => {
  it("returns only published destinations", async () => {
    const result = await repository().listPublished(destinationListQuerySchema.parse({ pageSize: "48" }));
    expect(result.items.map((item) => item.slug)).not.toContain("hidden-valley");
    expect(result.total).toBe(6);
  });

  it("paginates in name order and reports whether a next page exists", async () => {
    const first = await repository().listPublished(destinationListQuerySchema.parse({ pageSize: "2", page: "1" }));
    const second = await repository().listPublished(destinationListQuerySchema.parse({ pageSize: "2", page: "2" }));

    expect(first.items.map((item) => item.nameEn)).toEqual(["100% Discount Peak", "Fairy Meadows"]);
    expect(second.items.map((item) => item.nameEn)).toEqual(["Hunza", "Murree"]);
    expect(first.hasNextPage).toBe(true);
  });

  it("returns an empty page beyond the last result without failing", async () => {
    const result = await repository().listPublished(destinationListQuerySchema.parse({ page: "50", pageSize: "12" }));
    expect(result.items).toEqual([]);
    expect(result.total).toBe(6);
    expect(result.hasNextPage).toBe(false);
  });

  it("filters by region slug", async () => {
    const result = await repository().listPublished(destinationListQuerySchema.parse({ region: "punjab" }));
    expect(result.items.map((item) => item.nameEn)).toEqual(["100% Discount Peak", "Murree", "Naran"]);
    expect(result.items.every((item) => item.regionSlug === "punjab")).toBe(true);
  });

  it("searches names case-insensitively", async () => {
    const result = await repository().listPublished(destinationListQuerySchema.parse({ q: "SKARDU" }));
    expect(result.items.map((item) => item.slug)).toEqual(["skardu"]);
  });

  it("treats a percent sign in the search as literal text, not a wildcard", async () => {
    const result = await repository().listPublished(destinationListQuerySchema.parse({ q: "%" }));
    expect(result.items.map((item) => item.slug)).toEqual(["discount-100"]);
  });

  it("does not return draft destinations even when they match the search", async () => {
    const result = await repository().listPublished(destinationListQuerySchema.parse({ q: "Hidden" }));
    expect(result.items).toEqual([]);
  });
});

describe("destination listing functions are server-only", () => {
  it("denies anonymous visitors the right to call the listing function", async () => {
    const outcome = await db
      .transaction(async (tx) => {
        await tx.exec("set local role anon");
        return tx.query("select * from public.list_published_destinations(null, null, 12, 0)");
      })
      .then(() => "allowed")
      .catch((error: Error) => error.message);

    expect(outcome).toMatch(/permission denied/);
  });
});

describe("destination search edge cases", () => {
  it("never lists archived destinations, even when they match the search", async () => {
    const result = await repository().listPublished(destinationListQuerySchema.parse({ q: "Old Fort" }));
    expect(result.items).toEqual([]);
  });

  it("finds a destination by its Urdu name", async () => {
    await db.exec("update public.destinations set name_ur = 'ہنزہ' where slug = 'hunza'");
    const result = await repository().listPublished(destinationListQuerySchema.parse({ q: "ہنزہ" }));
    expect(result.items.map((item) => item.slug)).toEqual(["hunza"]);
  });

  it("returns an empty result, not an error, for an unknown region", async () => {
    const result = await repository().listPublished(destinationListQuerySchema.parse({ region: "no-such-region" }));
    expect(result.items).toEqual([]);
    expect(result.total).toBe(0);
    expect(result.hasNextPage).toBe(false);
  });

  it("counts results across pages consistently with the filter", async () => {
    const result = await repository().listPublished(
      destinationListQuerySchema.parse({ region: "gilgit-baltistan", pageSize: "2", page: "2" }),
    );
    expect(result.total).toBe(3);
    expect(result.items).toHaveLength(1);
    expect(result.hasNextPage).toBe(false);
  });
});
