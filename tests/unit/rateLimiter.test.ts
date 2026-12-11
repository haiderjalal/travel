import { describe, expect, it } from "vitest";

import { buildRateLimitKey, normaliseIp } from "@/lib/rateLimit/rateLimitKey";
import { createRateLimiter } from "@/lib/rateLimit/rateLimiter";
import { createMemoryRateLimitStore } from "../helpers/memoryRateLimitStore";

const WINDOW_MS = 60_000;

function limiterAt(clock: { now: number }, limit = 3) {
  return createRateLimiter({
    store: createMemoryRateLimitStore(),
    limit,
    windowMs: WINDOW_MS,
    now: () => clock.now,
  });
}

describe("createRateLimiter", () => {
  it("allows requests up to the limit and blocks the next one", async () => {
    const clock = { now: 1_000_000 };
    const limiter = limiterAt(clock);

    const decisions = [];
    for (let index = 0; index < 4; index += 1) {
      decisions.push(await limiter.consume("ip:1.2.3.4"));
    }

    expect(decisions.map((decision) => decision.allowed)).toEqual([true, true, true, false]);
    expect(decisions[2]?.remaining).toBe(0);
    expect(decisions[3]?.remaining).toBe(0);
  });

  it("resets when the window ends", async () => {
    const clock = { now: 1_000_000 };
    const limiter = limiterAt(clock, 1);

    expect((await limiter.consume("k")).allowed).toBe(true);
    expect((await limiter.consume("k")).allowed).toBe(false);

    clock.now = 1_000_000 + WINDOW_MS;
    expect((await limiter.consume("k")).allowed).toBe(true);
  });

  it("tracks different keys independently", async () => {
    const clock = { now: 1_000_000 };
    const limiter = limiterAt(clock, 1);

    expect((await limiter.consume("user:a")).allowed).toBe(true);
    expect((await limiter.consume("user:b")).allowed).toBe(true);
  });

  it("reports when the current window resets", async () => {
    const clock = { now: 1_000_000 };
    const decision = await limiterAt(clock).consume("k");
    expect(decision.resetAt).toBeGreaterThan(clock.now);
    expect(decision.resetAt - clock.now).toBeLessThanOrEqual(WINDOW_MS);
  });

  it("rejects an invalid limit or a window shorter than a second", () => {
    const store = createMemoryRateLimitStore();
    expect(() => createRateLimiter({ store, limit: 0, windowMs: WINDOW_MS })).toThrow(RangeError);
    expect(() => createRateLimiter({ store, limit: 1, windowMs: 100 })).toThrow(RangeError);
  });
});

describe("buildRateLimitKey", () => {
  it("prefers the user ID over the IP for signed-in callers", () => {
    expect(buildRateLimitKey("inquiry", { userId: "u-1", ip: "1.2.3.4" })).toBe("inquiry:user:u-1");
  });

  it("falls back to a normalised IP for anonymous callers", () => {
    expect(buildRateLimitKey("inquiry", { ip: " 2001:DB8::1 " })).toBe("inquiry:ip:2001:db8::1");
  });

  it("refuses a scope that is not a short lowercase identifier", () => {
    expect(() => buildRateLimitKey("Inquiry Form", { ip: "1.2.3.4" })).toThrow(RangeError);
  });

  it("refuses a missing or invalid IP when there is no user", () => {
    expect(() => buildRateLimitKey("inquiry", { ip: "not-an-ip" })).toThrow(RangeError);
    expect(() => buildRateLimitKey("inquiry", {})).toThrow(RangeError);
  });
});

describe("normaliseIp", () => {
  it("returns null for anything that is not an IP address", () => {
    expect(normaliseIp("1.2.3.4, 5.6.7.8")).toBeNull();
    expect(normaliseIp("<script>")).toBeNull();
  });
});
