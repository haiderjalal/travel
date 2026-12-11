import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { createIdempotencyStore } from "@/lib/idempotency/idempotencyStore";
import { hashRequest } from "@/lib/idempotency/requestHash";
import { createPgliteRpc } from "../helpers/pgliteRpc";
import { runIdempotent, type IdempotentOutcome } from "@/lib/idempotency/runIdempotent";

/**
 * Runs the real migrations on in-process PostgreSQL and drives the same store
 * the server will use, so the atomic claim and constraints are tested for real.
 */

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");
const USER_A = "00000000-0000-4000-8000-00000000000a";
const USER_B = "00000000-0000-4000-8000-00000000000b";
const KEY = "booking-req-0001";

let db: PGlite;

beforeAll(async () => {
  db = await PGlite.create({ extensions: { postgis } });
  await db.exec("create schema if not exists extensions;");
  // Supabase provides these roles; a local PostgreSQL needs them created first.
  await db.exec(
    "do $$ begin if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if; if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if; end $$;",
  );
  await db.exec("create schema if not exists auth; create table auth.users (id uuid primary key);");
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0001_baseline.sql"), "utf8"));
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0003_idempotency.sql"), "utf8"));
  // Supabase provides service_role; the function grants need it to exist first.
  await db.exec("do $$ begin if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if; end $$;");
  await db.exec(readFileSync(join(MIGRATIONS_DIR, "0007_idempotency_functions.sql"), "utf8"));
  await db.exec(`insert into auth.users (id) values ('${USER_A}'), ('${USER_B}');`);
  await db.exec("grant usage on schema public to anon, authenticated;");
}, 120_000);

afterAll(async () => {
  await db?.close();
});

beforeEach(async () => {
  await db.exec("delete from public.idempotency_records;");
});

const store = (): ReturnType<typeof createIdempotencyStore> => createIdempotencyStore(createPgliteRpc(db));

function runFor(
  userId: string | null,
  payload: unknown,
  handler: () => Promise<{ status: number; body: unknown }>,
): Promise<IdempotentOutcome> {
  return runIdempotent({
    store: store(),
    userId,
    key: KEY,
    payload,
    requestHash: hashRequest(payload),
    handler,
  });
}

describe("runIdempotent against PostgreSQL", () => {
  it("runs the handler once and replays the stored response on retry", async () => {
    let calls = 0;
    const handler = async () => {
      calls += 1;
      return { status: 201, body: { inquiryId: "inq-1" } };
    };

    const first = await runFor(USER_A, { city: "Hunza" }, handler);
    const second = await runFor(USER_A, { city: "Hunza" }, handler);

    expect(first.kind).toBe("executed");
    expect(second).toEqual({ kind: "replayed", response: { status: 201, body: { inquiryId: "inq-1" } } });
    expect(calls).toBe(1);
  });

  it("rejects a reused key with a different payload without running the handler", async () => {
    let calls = 0;
    const handler = async () => {
      calls += 1;
      return { status: 201, body: {} };
    };

    await runFor(USER_A, { city: "Hunza" }, handler);
    const reused = await runFor(USER_A, { city: "Skardu" }, handler);

    expect(reused).toEqual({ kind: "key_reused" });
    expect(calls).toBe(1);
  });

  it("lets the same key be used independently by two users", async () => {
    let calls = 0;
    const handler = async () => {
      calls += 1;
      return { status: 201, body: {} };
    };

    await runFor(USER_A, { city: "Hunza" }, handler);
    const other = await runFor(USER_B, { city: "Hunza" }, handler);

    expect(other.kind).toBe("executed");
    expect(calls).toBe(2);
  });

  it("dedupes anonymous requests that share a key", async () => {
    let calls = 0;
    const handler = async () => {
      calls += 1;
      return { status: 201, body: {} };
    };

    await runFor(null, { city: "Hunza" }, handler);
    const repeat = await runFor(null, { city: "Hunza" }, handler);

    expect(repeat.kind).toBe("replayed");
    expect(calls).toBe(1);
  });

  it("releases the claim when the handler fails so a retry can succeed", async () => {
    await expect(
      runFor(USER_A, { city: "Hunza" }, async () => {
        throw new Error("provider timeout");
      }),
    ).rejects.toThrow("provider timeout");

    const retry = await runFor(USER_A, { city: "Hunza" }, async () => ({ status: 201, body: {} }));
    expect(retry.kind).toBe("executed");
  });

  it("runs the handler exactly once when identical requests race", async () => {
    let calls = 0;
    const handler = async () => {
      calls += 1;
      // Hold the first request open so the others arrive while it is in progress.
      await new Promise((resolve) => setTimeout(resolve, 20));
      return { status: 201, body: { ok: true } };
    };

    const outcomes = await Promise.all(
      Array.from({ length: 10 }, () => runFor(USER_A, { city: "Hunza" }, handler)),
    );

    expect(calls).toBe(1);
    expect(outcomes.filter((outcome) => outcome.kind === "executed")).toHaveLength(1);
  });

  it("denies a signed-in client any direct access to the table", async () => {
    const outcome = await db
      .transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        return tx.query("select id from public.idempotency_records");
      })
      .then(() => "allowed")
      .catch((error: Error) => error.message);

    expect(outcome).toMatch(/permission denied/);
  });
});

describe("idempotency functions are server-only", () => {
  it("denies a signed-in client the right to call the claim function", async () => {
    const outcome = await db
      .transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        return tx.query(
          "select * from public.claim_idempotency_key(null, 'some-key-1', repeat('a', 64), now() + interval '1 day')",
        );
      })
      .then(() => "allowed")
      .catch((error: Error) => error.message);

    expect(outcome).toMatch(/permission denied/);
  });
});
