import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";

import { getPublishedDestinationDetail } from "@/lib/destinations/destinationDetailRepository";
import { createPgliteRpc } from "../helpers/pgliteRpc";
import { createDestinationDatabase } from "../helpers/destinationDatabase";

const POINT = "SRID=4326;POINT(74.6553 36.3167)";
const HUNZA_ID = "00000000-0000-4000-8000-0000000000d1";
const HIDDEN_ID = "00000000-0000-4000-8000-0000000000d2";
const BARE_ID = "00000000-0000-4000-8000-0000000000d3";

let db: PGlite;

beforeAll(async () => {
  db = await createDestinationDatabase([
    "0001_baseline.sql",
    "0006_destinations.sql",
    "0009_destination_detail_function.sql",
  ]);
  await db.exec(`
    insert into public.regions (id, slug, name_en, name_ur, region_type) values
      ('00000000-0000-4000-8000-0000000000e1', 'gilgit-baltistan', 'Gilgit-Baltistan', 'گلگت بلتستان', 'province');

    insert into public.destinations (id, region_id, slug, name_en, name_ur, description_en, location, status, published_at) values
      ('${HUNZA_ID}', '00000000-0000-4000-8000-0000000000e1', 'hunza', 'Hunza', 'ہنزہ', 'A valley.', '${POINT}', 'published', now()),
      ('${HIDDEN_ID}', '00000000-0000-4000-8000-0000000000e1', 'hidden-valley', 'Hidden Valley', null, null, '${POINT}', 'draft', null),
      ('${BARE_ID}', '00000000-0000-4000-8000-0000000000e1', 'bare-peak', 'Bare Peak', null, null, '${POINT}', 'published', now()),
      ('00000000-0000-4000-8000-0000000000d4', '00000000-0000-4000-8000-0000000000e1', 'old-fort', 'Old Fort', null, null, '${POINT}', 'archived', null);

    insert into public.attractions (destination_id, name_en, category, verification_status, opening_hours) values
      ('${HUNZA_ID}', 'Baltit Fort', 'heritage', 'verified', '{"daily":"09:00-17:00"}'),
      ('${HUNZA_ID}', 'Attabad Lake', 'nature', 'unverified', '{}');

    insert into public.destination_media (destination_id, storage_path, alt_en, licence, sort_order) values
      ('${HUNZA_ID}', 'hunza/second.jpg', 'Second view', 'CC BY 4.0', 2),
      ('${HUNZA_ID}', 'hunza/first.jpg', 'First view', 'CC0', 1);

    insert into public.destination_tags (id, slug, name_en) values
      ('00000000-0000-4000-8000-0000000000f1', 'mountains', 'Mountains');
    insert into public.destination_tag_links (destination_id, tag_id) values
      ('${HUNZA_ID}', '00000000-0000-4000-8000-0000000000f1');
  `);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

const load = (slug: string): ReturnType<typeof getPublishedDestinationDetail> =>
  getPublishedDestinationDetail(createPgliteRpc(db), slug);

describe("published destination detail", () => {
  it("returns the destination with its region, coordinates, attractions, media and tags", async () => {
    const detail = await load("hunza");

    expect(detail).not.toBeNull();
    expect(detail?.nameEn).toBe("Hunza");
    expect(detail?.nameUr).toBe("ہنزہ");
    expect(detail?.region.slug).toBe("gilgit-baltistan");
    expect(detail?.latitude).toBeCloseTo(36.3167, 4);
    expect(detail?.longitude).toBeCloseTo(74.6553, 4);
    expect(detail?.tags.map((tag) => tag.slug)).toEqual(["mountains"]);
  });

  it("returns media in sort order with licence information", async () => {
    const detail = await load("hunza");
    expect(detail?.media.map((item) => item.storagePath)).toEqual(["hunza/first.jpg", "hunza/second.jpg"]);
    expect(detail?.media[0]?.licence).toBe("CC0");
  });

  it("returns attractions with their verification status so the page can label them", async () => {
    const detail = await load("hunza");
    expect(detail?.attractions.map((item) => [item.nameEn, item.verificationStatus])).toEqual([
      ["Attabad Lake", "unverified"],
      ["Baltit Fort", "verified"],
    ]);
    expect(detail?.attractions[1]?.openingHours).toEqual({ daily: "09:00-17:00" });
  });

  it("returns empty lists for a destination with no attractions, media or tags", async () => {
    const detail = await load("bare-peak");
    expect(detail?.attractions).toEqual([]);
    expect(detail?.media).toEqual([]);
    expect(detail?.tags).toEqual([]);
    expect(detail?.descriptionEn).toBeNull();
  });

  it("returns null for a draft destination, even though its slug is valid", async () => {
    expect(await load("hidden-valley")).toBeNull();
  });

  it("returns null for an archived destination", async () => {
    expect(await load("old-fort")).toBeNull();
  });

  it("returns null for an unknown slug", async () => {
    expect(await load("no-such-place")).toBeNull();
  });

  it("rejects a malformed slug before querying the database", async () => {
    await expect(load("Hunza; drop table")).rejects.toThrow();
  });

  it("denies anonymous visitors the right to call the detail function", async () => {
    const outcome = await db
      .transaction(async (tx) => {
        await tx.exec("set local role anon");
        return tx.query("select * from public.get_published_destination_detail('hunza')");
      })
      .then(() => "allowed")
      .catch((error: Error) => error.message);

    expect(outcome).toMatch(/permission denied/);
  });
});
