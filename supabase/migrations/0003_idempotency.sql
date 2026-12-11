-- Idempotency records: stores the first response for a client-supplied key so
-- retries (double clicks, network resends) return the same result instead of
-- repeating the side effect. Server-only: no client role can read or write it.

create table public.idempotency_records (
  id uuid primary key default gen_random_uuid(),
  -- Null for anonymous requests. "nulls not distinct" still makes the key unique for them.
  user_id uuid references auth.users (id) on delete cascade,
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 128),
  request_hash text not null check (char_length(request_hash) = 64),
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  response_status integer check (response_status between 100 and 599),
  response_body jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null,
  constraint idempotency_records_user_key_unique unique nulls not distinct (user_id, idempotency_key),
  constraint idempotency_records_completed_has_response
    check (status = 'in_progress' or response_status is not null)
);

comment on table public.idempotency_records is
  'Server-only idempotency keys. Rows expire via expires_at and are cleaned up on reuse.';

create index idempotency_records_expires_at_idx on public.idempotency_records (expires_at);

create trigger idempotency_records_set_updated_at
  before update on public.idempotency_records
  for each row execute function public.set_updated_at();

alter table public.idempotency_records enable row level security;

-- No policies and no grants: anon and authenticated are denied. The server
-- reaches this table with a server-side role only.
revoke all on public.idempotency_records from anon, authenticated;
