import { describe, expect, it } from "vitest";

import { updateProfileSchema } from "@/lib/validations/profile";

describe("updateProfileSchema", () => {
  it("trims the display name and lowercases the username", () => {
    const parsed = updateProfileSchema.parse({ displayName: "  Amina  ", username: "Amina_01" });
    expect(parsed).toEqual({ displayName: "Amina", username: "amina_01" });
  });

  it("rejects an empty display name", () => {
    expect(updateProfileSchema.safeParse({ displayName: "   " }).success).toBe(false);
  });

  it("rejects a username that is too short", () => {
    expect(updateProfileSchema.safeParse({ username: "ab" }).success).toBe(false);
  });

  it("rejects an unsupported locale", () => {
    expect(updateProfileSchema.safeParse({ preferredLocale: "fr" }).success).toBe(false);
  });

  it("rejects fields a client may not set, such as a role", () => {
    expect(updateProfileSchema.safeParse({ role: "admin" }).success).toBe(false);
  });

  it("accepts an empty update", () => {
    expect(updateProfileSchema.safeParse({}).success).toBe(true);
  });
});
