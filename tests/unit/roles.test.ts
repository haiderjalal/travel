import { describe, expect, it } from "vitest";

import { isRole, ROLES } from "@/lib/auth/roles";

describe("isRole", () => {
  it("accepts every declared role", () => {
    for (const role of ROLES) {
      expect(isRole(role)).toBe(true);
    }
  });

  it("rejects unknown and non-string values", () => {
    expect(isRole("superadmin")).toBe(false);
    expect(isRole("Admin")).toBe(false);
    expect(isRole(undefined)).toBe(false);
    expect(isRole({ role: "admin" })).toBe(false);
  });
});
