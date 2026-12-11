import { describe, expect, it } from "vitest";

import { parseServiceRoleEnv } from "@/lib/env/serviceRoleEnv";

const SECRET = "sb_secret_0123456789abcdefghij";

describe("parseServiceRoleEnv", () => {
  it("accepts a configured service-role key", () => {
    expect(parseServiceRoleEnv({ SUPABASE_SERVICE_ROLE_KEY: SECRET }).SUPABASE_SERVICE_ROLE_KEY).toBe(SECRET);
  });

  it("names the variable when it is missing, without echoing any value", () => {
    expect(() => parseServiceRoleEnv({})).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
  });

  it("rejects a key that is too short to be real", () => {
    let message = "";
    try {
      parseServiceRoleEnv({ SUPABASE_SERVICE_ROLE_KEY: "short" });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(message).not.toContain("short");
  });
});
