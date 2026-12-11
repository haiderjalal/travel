import type { IdempotencyRecord } from "@/lib/idempotency/decision";

/** Minimal query function so the store works with any server-side Postgres client. */
export type SqlExecutor = (text: string, params: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

export type BeginResult =
  | { kind: "created"; id: string }
  | { kind: "existing"; record: IdempotencyRecord };

export interface BeginInput {
  userId: string | null;
  key: string;
  requestHash: string;
  expiresAt: Date;
  now: Date;
}

const RECORD_COLUMNS = `id, request_hash, status, response_status, response_body`;

function toRecord(row: Record<string, unknown>): IdempotencyRecord {
  return {
    id: String(row.id),
    requestHash: String(row.request_hash),
    status: row.status === "completed" ? "completed" : "in_progress",
    responseStatus: row.response_status === null ? null : Number(row.response_status),
    responseBody: row.response_body ?? null,
  };
}

/**
 * Claims a key atomically. The unique constraint decides the winner, so two
 * concurrent requests with the same key cannot both create a record.
 */
export function createIdempotencyStore(execute: SqlExecutor): {
  begin(input: BeginInput): Promise<BeginResult>;
  complete(id: string, responseStatus: number, responseBody: unknown): Promise<void>;
  release(id: string): Promise<void>;
} {
  return {
    async begin(input) {
      // Remove an expired record for this key so the key can be claimed again.
      await execute(
        `delete from public.idempotency_records
           where user_id is not distinct from $1
             and idempotency_key = $2
             and expires_at <= $3`,
        [input.userId, input.key, input.now.toISOString()],
      );

      const inserted = await execute(
        `insert into public.idempotency_records (user_id, idempotency_key, request_hash, expires_at)
           values ($1, $2, $3, $4)
           on conflict on constraint idempotency_records_user_key_unique do nothing
           returning id`,
        [input.userId, input.key, input.requestHash, input.expiresAt.toISOString()],
      );
      const createdId = inserted.rows[0]?.id;
      if (createdId !== undefined) {
        return { kind: "created", id: String(createdId) };
      }

      const existing = await execute(
        `select ${RECORD_COLUMNS} from public.idempotency_records
           where user_id is not distinct from $1 and idempotency_key = $2`,
        [input.userId, input.key],
      );
      const row = existing.rows[0];
      if (row === undefined) {
        throw new Error("Idempotency record vanished between insert and read.");
      }
      return { kind: "existing", record: toRecord(row) };
    },

    async complete(id, responseStatus, responseBody) {
      await execute(
        `update public.idempotency_records
           set status = 'completed', response_status = $2, response_body = $3::jsonb
           where id = $1 and status = 'in_progress'`,
        [id, responseStatus, JSON.stringify(responseBody ?? null)],
      );
    },

    async release(id) {
      // Lets a client retry after a failure. Only in-progress rows may be removed.
      await execute(`delete from public.idempotency_records where id = $1 and status = 'in_progress'`, [id]);
    },
  };
}
