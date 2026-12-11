import { describe, expect, it } from "vitest";

import { withDegradation } from "@/lib/degraded/degradedResult";

const isOutage = (error: unknown): boolean => error instanceof Error && error.message === "outage";

describe("withDegradation", () => {
  it("wraps a successful call as available", async () => {
    await expect(withDegradation(async () => 42, isOutage)).resolves.toEqual({ status: "available", value: 42 });
  });

  it("turns a recognised outage into a degraded result", async () => {
    await expect(
      withDegradation(async () => {
        throw new Error("outage");
      }, isOutage),
    ).resolves.toEqual({ status: "degraded", reason: "unavailable" });
  });

  it("rethrows errors it does not recognise", async () => {
    await expect(
      withDegradation(async () => {
        throw new Error("bug");
      }, isOutage),
    ).rejects.toThrow("bug");
  });
});
