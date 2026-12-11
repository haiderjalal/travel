import { describe, expect, it } from "vitest";

import { buildTripPhotoPath } from "@/lib/trips/tripPhotoPath";

const TRIP_ID = "00000000-0000-4000-8000-0000000000a1";

describe("buildTripPhotoPath", () => {
  it("places the file in the trip's folder with a random name", () => {
    const path = buildTripPhotoPath(TRIP_ID, "jpg");
    expect(path).toMatch(new RegExp(`^${TRIP_ID}/[0-9a-f-]{36}\\.jpg$`));
  });

  it("gives each photo a different name", () => {
    expect(buildTripPhotoPath(TRIP_ID, "png")).not.toBe(buildTripPhotoPath(TRIP_ID, "png"));
  });

  it("normalises the extension to lowercase", () => {
    expect(buildTripPhotoPath(TRIP_ID, "WEBP")).toMatch(/\.webp$/);
  });

  it("refuses an extension that is not an image type", () => {
    expect(() => buildTripPhotoPath(TRIP_ID, "html")).toThrow();
    expect(() => buildTripPhotoPath(TRIP_ID, "svg")).toThrow();
  });

  it("refuses a trip id that is not a uuid, so it cannot escape the folder", () => {
    expect(() => buildTripPhotoPath("../other", "jpg")).toThrow();
  });
});
