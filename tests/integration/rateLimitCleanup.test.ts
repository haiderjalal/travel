import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { deleteExpiredRateLimitCounters } from "@/lib/rateLimit/rateLimitCleanup";
import { createDestinationDatabase } from "../helpers/destinationDatabase";
import { createPgliteRpc } from "../helpers/pgliteRpc";

let db: PGlite;

beforeAll(async () => {
  db = await createDestinationDatabase(["0011_rate_limits.sql", "0012_rate_limit_cleanup.sql"]);
  await db.exec(`
    insert into public.rate_limit_counters (key, request_count, expires_at) values
      ('old-1', 3, now() - interval '1 hour'),
      ('old-2', 1, now() - interval '2 hours'),
      ('old-3', 5, now() - interval '3 hours'),
      ('live-1', 2, now() + interval '1 hour');
  `);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

const rpc = (): ReturnType<typeof createPgliteRpc> => createPgliteRpc(db);

async function remainingKeys(): Promise<string[]> {
  const result = await db.query<{ key: string }>("select key from public.rate_limit_counters order by key");
  return result.rows.map((row) => row.key);
}

describe("expired rate-limit counter cleanup", () => {
  it("deletes only a bounded batch of expired counters", async () => {
    const deleted = await deleteExpiredRateLimitCounters(rpc(), 2);
    expect(deleted).toBe(2);
    expect(await remainingKeys()).toContain("live-1");
  });

  it("deletes the rest on the next batch and reports zero once nothing is left", async () => {
    expect(await deleteExpiredRateLimitCounters(rpc(), 10)).toBe(1);
    expect(await deleteExpiredRateLimitCounters(rpc(), 10)).toBe(0);
    expect(await remainingKeys()).toEqual(["live-1"]);
  });

  it("never deletes a counter whose window is still open", async () => {
    expect(await deleteExpiredRateLimitCounters(rpc(), 100)).toBe(0);
    expect(await remainingKeys()).toEqual(["live-1"]);
  });

  it("refuses a batch size outside the allowed range", async () => {
    await expect(deleteExpiredRateLimitCounters(rpc(), 0)).rejects.toThrow();
    await expect(deleteExpiredRateLimitCounters(rpc(), 10_001)).rejects.toThrow();
  });

  it("denies signed-in users the right to run cleanup", async () => {
    const outcome = await db
      .transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        return tx.query("select public.delete_expired_rate_limit_counters(10)");
      })
      .then(() => "allowed")
      .catch((error: Error) => error.message);
    expect(outcome).toMatch(/permission denied/);
  });
});
