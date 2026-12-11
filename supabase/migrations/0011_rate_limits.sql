-- Shared rate-limit counters. Serverless instances do not share memory, so the
-- counter lives in the database. Clients cannot read or write it; only the
-- service role may call the increment function.

create table public.rate_limit_counters (
  key text primary key check (char_length(key) between 1 and 200),
  request_count integer not null default 0 check (request_count >= 0),
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create index rate_limit_counters_expires_at_idx on public.rate_limit_counters (expires_at);

alter table public.rate_limit_counters enable row level security;
revoke all on public.rate_limit_counters from anon, authenticated;
grant select, insert, update, delete on public.rate_limit_counters to service_role;

-- Increments the counter for a key in one statement. An expired counter starts
-- again at 1, so the check, the increment and the window reset cannot be split
-- by a concurrent request.
create function public.increment_rate_limit_counter(p_key text, p_ttl_ms integer)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_ttl_ms < 1 or p_ttl_ms > 86400000 then
    raise exception 'Rate limit window is out of range' using errcode = '22023';
  end if;

  insert into public.rate_limit_counters as c (key, request_count, expires_at)
  values (p_key, 1, now() + (p_ttl_ms * interval '1 millisecond'))
  on conflict (key) do update
    set request_count = case when c.expires_at > now() then c.request_count + 1 else 1 end,
        expires_at = case when c.expires_at > now() then c.expires_at else excluded.expires_at end,
        updated_at = now()
  returning c.request_count into v_count;

  return v_count;
end;
$$;

revoke execute on function public.increment_rate_limit_counter(text, integer) from public, anon, authenticated;
grant execute on function public.increment_rate_limit_counter(text, integer) to service_role;
