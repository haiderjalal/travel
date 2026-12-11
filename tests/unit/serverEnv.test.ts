import { describe, expect, it } from "vitest";

import { EnvValidationError, parseServerEnv } from "@/lib/env/serverEnv";

describe("parseServerEnv", () => {
  it("accepts an absolute https APP_BASE_URL", () => {
    const env = parseServerEnv({ APP_BASE_URL: "https://safarnama.example" });

    expect(env.APP_BASE_URL).toBe("https://safarnama.example");
  });

  it("accepts http for local development", () => {
    const env = parseServerEnv({ APP_BASE_URL: "http://localhost:3000" });

    expect(env.APP_BASE_URL).toBe("http://localhost:3000");
  });

  it("names the missing variable when it is absent", () => {
    expect(() => parseServerEnv({})).toThrowError(EnvValidationError);

    try {
      parseServerEnv({});
    } catch (error) {
      expect(error).toBeInstanceOf(EnvValidationError);
      expect((error as EnvValidationError).missingOrInvalid).toEqual([
        "APP_BASE_URL",
      ]);
    }
  });

  it("rejects non-http(s) protocols", () => {
    expect(() =>
      parseServerEnv({ APP_BASE_URL: "javascript:alert(1)" }),
    ).toThrowError(EnvValidationError);
  });

  it("never echoes the rejected value in the error message", () => {
    const secretLikeValue = "not-a-url-secret-12345";

    try {
      parseServerEnv({ APP_BASE_URL: secretLikeValue });
      expect.fail("expected validation to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(EnvValidationError);
      expect((error as Error).message).not.toContain(secretLikeValue);
    }
  });
});
