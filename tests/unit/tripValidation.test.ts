import { describe, expect, it } from "vitest";

import { createTripSchema, updateTripSchema } from "@/lib/validations/trip";

describe("createTripSchema", () => {
  it("accepts a minimal trip and applies private visibility by default", () => {
    const parsed = createTripSchema.parse({ title: "  Karakoram Loop  " });
    expect(parsed.title).toBe("Karakoram Loop");
    expect(parsed.visibility).toBe("private");
    expect(parsed.startDate).toBeNull();
  });

  it("accepts a full trip with ordered dates", () => {
    const parsed = createTripSchema.parse({
      title: "Hunza",
      description: "Apricot season",
      startDate: "2026-04-01",
      endDate: "2026-04-10",
      visibility: "public",
    });
    expect(parsed.visibility).toBe("public");
  });

  it("rejects a blank title", () => {
    expect(createTripSchema.safeParse({ title: "   " }).success).toBe(false);
  });

  it("rejects an end date before the start date", () => {
    const result = createTripSchema.safeParse({ title: "Swat", startDate: "2026-05-10", endDate: "2026-05-01" });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown visibility value", () => {
    expect(createTripSchema.safeParse({ title: "Swat", visibility: "friends" }).success).toBe(false);
  });

  it("rejects a malformed date", () => {
    expect(createTripSchema.safeParse({ title: "Swat", startDate: "10/05/2026" }).success).toBe(false);
  });

  it("rejects server-controlled fields such as the owner or share token", () => {
    expect(createTripSchema.safeParse({ title: "Swat", owner_id: "x" }).success).toBe(false);
    expect(createTripSchema.safeParse({ title: "Swat", share_token: "abc" }).success).toBe(false);
  });
});

describe("updateTripSchema", () => {
  it("accepts a visibility-only change", () => {
    expect(updateTripSchema.parse({ visibility: "unlisted" })).toEqual({ visibility: "unlisted" });
  });

  it("accepts an empty update, so callers decide whether to send one", () => {
    expect(updateTripSchema.parse({})).toEqual({});
  });

  it("rejects an update where both dates are present and out of order", () => {
    expect(updateTripSchema.safeParse({ startDate: "2026-06-10", endDate: "2026-06-01" }).success).toBe(false);
  });

  it("leaves a single date to the database to check against the stored other date", () => {
    expect(updateTripSchema.safeParse({ endDate: "2026-06-01" }).success).toBe(true);
  });

  it("rejects fields the client may not change", () => {
    expect(updateTripSchema.safeParse({ owner_id: "someone-else" }).success).toBe(false);
  });
});
