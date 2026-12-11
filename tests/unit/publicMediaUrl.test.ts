import { describe, expect, it } from "vitest";

import { toPublicMediaUrl } from "@/lib/media/destinationMedia";

const SUPABASE = "https://project.supabase.co";

describe("toPublicMediaUrl", () => {
  it("builds the public URL for a valid path", () => {
    expect(toPublicMediaUrl(SUPABASE, "hunza/fort.jpg")).toBe(
      "https://project.supabase.co/storage/v1/object/public/public-media/hunza/fort.jpg",
    );
  });

  it("returns null for a path with traversal", () => {
    expect(toPublicMediaUrl(SUPABASE, "../private/secret.jpg")).toBeNull();
  });

  it("returns null for a file type that is not an image", () => {
    expect(toPublicMediaUrl(SUPABASE, "hunza/page.html")).toBeNull();
  });
});
