import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createRateLimiter } from "@/lib/rateLimit/rateLimiter";
import { createRpcRateLimitStore } from "@/lib/rateLimit/rpcRateLimitStore";
import { createDestinationDatabase } from "../helpers/destinationDatabase";
import { createPgliteRpc } from "../helpers/pgliteRpc";

const WINDOW_MS = 60_000;

let db: PGlite;

beforeAll(async () => {
  db = await createDestinationDatabase(["0011_rate_limits.sql"]);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

const store = (): ReturnType<typeof createRpcRateLimitStore> => createRpcRateLimitStore(createPgliteRpc(db));

describe("shared rate-limit store", () => {
  it("counts requests for one key within a window", async () => {
    expect(await store().incrementWindow("contact:user-1", WINDOW_MS)).toBe(1);
    expect(await store().incrementWindow("contact:user-1", WINDOW_MS)).toBe(2);
    expect(await store().incrementWindow("contact:user-1", WINDOW_MS)).toBe(3);
  });

  it("keeps separate counters for separate keys", async () => {
    expect(await store().incrementWindow("contact:user-2", WINDOW_MS)).toBe(1);
  });

  it("starts again at 1 once the window has expired", async () => {
    await db.exec("update public.rate_limit_counters set expires_at = now() - interval '1 second' where key = 'contact:user-1'");
    expect(await store().incrementWindow("contact:user-1", WINDOW_MS)).toBe(1);
  });

  it("refuses a key that is empty or too long, before querying", async () => {
    await expect(store().incrementWindow("", WINDOW_MS)).rejects.toThrow();
    await expect(store().incrementWindow("k".repeat(201), WINDOW_MS)).rejects.toThrow();
  });

  it("refuses a window longer than one day", async () => {
    await expect(store().incrementWindow("contact:user-3", 86_400_001)).rejects.toThrow();
  });

  it("denies signed-in users the right to call the increment function", async () => {
    const outcome = await db
      .transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        return tx.query("select public.increment_rate_limit_counter('x', 1000)");
      })
      .then(() => "allowed")
      .catch((error: Error) => error.message);
    expect(outcome).toMatch(/permission denied/);
  });
});

describe("rate limiter over the shared store", () => {
  it("allows up to the limit and denies the next request", async () => {
    const limiter = createRateLimiter({ store: store(), limit: 3, windowMs: WINDOW_MS });
    const decisions = [];
    for (let attempt = 0; attempt < 5; attempt += 1) {
      decisions.push((await limiter.consume("inquiry:user-9")).allowed);
    }
    expect(decisions).toEqual([true, true, true, false, false]);
  });
});
