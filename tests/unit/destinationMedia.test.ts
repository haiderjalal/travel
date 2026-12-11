import { describe, expect, it } from "vitest";

import { buildPublicMediaUrl, destinationMediaInputSchema } from "@/lib/media/destinationMedia";

const VALID = {
  storagePath: "hunza/baltit-fort.jpg",
  altEn: "  Baltit Fort above the valley  ",
  licence: "CC BY 4.0",
};

describe("destinationMediaInputSchema", () => {
  it("accepts valid metadata and trims alt text", () => {
    const parsed = destinationMediaInputSchema.parse(VALID);
    expect(parsed.altEn).toBe("Baltit Fort above the valley");
    expect(parsed.altUr).toBeNull();
    expect(parsed.attribution).toBeNull();
    expect(parsed.sortOrder).toBe(0);
  });

  it("requires alt text", () => {
    expect(destinationMediaInputSchema.safeParse({ ...VALID, altEn: "   " }).success).toBe(false);
  });

  it("requires a licence", () => {
    expect(destinationMediaInputSchema.safeParse({ ...VALID, licence: "" }).success).toBe(false);
  });

  it("rejects path traversal and nested dots", () => {
    expect(destinationMediaInputSchema.safeParse({ ...VALID, storagePath: "../secret.jpg" }).success).toBe(false);
    expect(destinationMediaInputSchema.safeParse({ ...VALID, storagePath: "hunza/../x.jpg" }).success).toBe(false);
    expect(destinationMediaInputSchema.safeParse({ ...VALID, storagePath: "a.b.jpg" }).success).toBe(false);
  });

  it("rejects extensions other than JPEG, PNG and WebP", () => {
    expect(destinationMediaInputSchema.safeParse({ ...VALID, storagePath: "hunza/map.svg" }).success).toBe(false);
    expect(destinationMediaInputSchema.safeParse({ ...VALID, storagePath: "hunza/page.html" }).success).toBe(false);
  });

  it("rejects uppercase paths and absolute paths", () => {
    expect(destinationMediaInputSchema.safeParse({ ...VALID, storagePath: "Hunza/Fort.jpg" }).success).toBe(false);
    expect(destinationMediaInputSchema.safeParse({ ...VALID, storagePath: "/hunza/fort.jpg" }).success).toBe(false);
  });

  it("bounds the sort order", () => {
    expect(destinationMediaInputSchema.safeParse({ ...VALID, sortOrder: 1001 }).success).toBe(false);
    expect(destinationMediaInputSchema.safeParse({ ...VALID, sortOrder: -1 }).success).toBe(false);
  });
});

describe("buildPublicMediaUrl", () => {
  it("builds the public storage URL for a destination image", () => {
    expect(buildPublicMediaUrl("https://example.supabase.co", "hunza/baltit-fort.jpg")).toBe(
      "https://example.supabase.co/storage/v1/object/public/public-media/hunza/baltit-fort.jpg",
    );
  });

  it("ignores a trailing slash on the base URL", () => {
    expect(buildPublicMediaUrl("https://example.supabase.co/", "hunza/fort.png")).toBe(
      "https://example.supabase.co/storage/v1/object/public/public-media/hunza/fort.png",
    );
  });

  it("refuses an invalid path rather than building a URL from it", () => {
    expect(() => buildPublicMediaUrl("https://example.supabase.co", "../private/key.jpg")).toThrow();
  });
});
