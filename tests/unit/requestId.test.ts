import { describe, expect, it } from "vitest";

import { resolveRequestId } from "@/lib/logging/requestId";

describe("resolveRequestId", () => {
  it("reuses a well-formed incoming ID", () => {
    expect(resolveRequestId("abc12345-def6")).toBe("abc12345-def6");
  });

  it("generates an ID when the header is missing", () => {
    expect(resolveRequestId(null)).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("replaces IDs that could carry injected content", () => {
    const hostile = 'x"\r\nSet-Cookie: a=b';
    const resolved = resolveRequestId(hostile);
    expect(resolved).not.toBe(hostile);
    expect(resolved).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("rejects IDs that are too long", () => {
    expect(resolveRequestId("a".repeat(65))).not.toBe("a".repeat(65));
  });
});
