import { describe, expect, it } from "vitest";

import { parseIdempotencyKey } from "@/lib/idempotency/idempotencyKey";
import { hashRequest } from "@/lib/idempotency/requestHash";
import { interpretExistingRecord, type IdempotencyRecord } from "@/lib/idempotency/decision";

describe("parseIdempotencyKey", () => {
  it("accepts a typical UUID-style key", () => {
    expect(parseIdempotencyKey("3f2c9a10-1b2d-4c3e-9f00-aabbccddeeff")).toHaveLength(36);
  });

  it("rejects keys that are too short", () => {
    expect(() => parseIdempotencyKey("short")).toThrow();
  });

  it("rejects markup and control characters", () => {
    expect(() => parseIdempotencyKey("<script>alert(1)</script>")).toThrow();
    expect(() => parseIdempotencyKey("valid-key\r\nSet-Cookie")).toThrow();
  });
});

describe("hashRequest", () => {
  it("ignores object key order", () => {
    expect(hashRequest({ a: 1, b: { x: 1, y: 2 } })).toBe(hashRequest({ b: { y: 2, x: 1 }, a: 1 }));
  });

  it("changes when a value changes", () => {
    expect(hashRequest({ quantity: 1 })).not.toBe(hashRequest({ quantity: 2 }));
  });

  it("returns a 64-character hex digest", () => {
    expect(hashRequest({ any: "thing" })).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("interpretExistingRecord", () => {
  const base: IdempotencyRecord = {
    id: "r1",
    requestHash: "h1",
    status: "completed",
    responseStatus: 201,
    responseBody: { ok: true },
  };

  it("replays a completed request with the same payload", () => {
    expect(interpretExistingRecord(base, "h1")).toEqual({
      kind: "replay",
      responseStatus: 201,
      responseBody: { ok: true },
    });
  });

  it("rejects a reused key with a different payload", () => {
    expect(interpretExistingRecord(base, "other")).toEqual({ kind: "key_reused" });
  });

  it("reports in-progress while the first request is still running", () => {
    expect(
      interpretExistingRecord({ ...base, status: "in_progress", responseStatus: null }, "h1"),
    ).toEqual({ kind: "in_progress" });
  });
});
