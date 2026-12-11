import { describe, expect, it } from "vitest";

import { getDictionary } from "@/lib/i18n/dictionaries";
import { ROUTE_LIMITATIONS } from "@/lib/routing/routeDisplay";

describe("route limitation copy", () => {
  for (const locale of ["en", "ur"] as const) {
    it(`has non-empty text for every limitation in ${locale}`, () => {
      const copy = getDictionary(locale).routeLimitations;
      for (const limitation of ROUTE_LIMITATIONS) {
        expect(copy[limitation].trim().length).toBeGreaterThan(0);
      }
    });
  }

  it("keeps the English wording the owner approved", () => {
    expect(getDictionary("en").routeLimitations["no-live-traffic"]).toBe(
      "Times do not include live traffic, closures or delays.",
    );
  });
});
