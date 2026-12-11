import { describe, expect, it } from "vitest";

import { parsePublicEnv } from "@/lib/env/publicEnv";

const validSource = {
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_test_value",
};

describe("parsePublicEnv", () => {
  it("accepts an https Supabase URL and a publishable key", () => {
    expect(parsePublicEnv(validSource).NEXT_PUBLIC_SUPABASE_URL).toBe("https://example.supabase.co");
  });

  it("rejects a non-https Supabase URL", () => {
    expect(() =>
      parsePublicEnv({ ...validSource, NEXT_PUBLIC_SUPABASE_URL: "http://example.supabase.co" }),
    ).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });

  it("names the missing key but never echoes any value", () => {
    let message = "";
    try {
      parsePublicEnv({ NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co" });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("NEXT_PUBLIC_SUPABASE_ANON_KEY");
    expect(message).not.toContain("example.supabase.co");
  });
});
