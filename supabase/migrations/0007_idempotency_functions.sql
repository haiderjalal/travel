-- Idempotency steps called through Supabase RPC with the service-role key.
-- The claim must be atomic, so it runs as one database function rather than
-- several client round trips. Only the service role may execute these functions.

create function public.claim_idempotency_key(
  p_user_id uuid,
  p_key text,
  p_request_hash text,
  p_expires_at timestamptz
)
returns table (
  was_created boolean,
  record_id uuid,
  record_hash text,
  record_status text,
  record_response_status integer,
  record_response_body jsonb
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inserted public.idempotency_records%rowtype;
begin
  -- Remove an expired record for this key so it can be claimed again.
  delete from public.idempotency_records r
    where r.user_id is not distinct from p_user_id
      and r.idempotency_key = p_key
      and r.expires_at <= now();

  insert into public.idempotency_records (user_id, idempotency_key, request_hash, expires_at)
    values (p_user_id, p_key, p_request_hash, p_expires_at)
    on conflict on constraint idempotency_records_user_key_unique do nothing
    returning * into v_inserted;

  if found then
    return query select true, v_inserted.id, v_inserted.request_hash, v_inserted.status,
      v_inserted.response_status, v_inserted.response_body;
    return;
  end if;

  -- Another request owns the key. Read it in a fresh statement so the
  -- row committed by that request is visible.
  return query
    select false, r.id, r.request_hash, r.status, r.response_status, r.response_body
    from public.idempotency_records r
    where r.user_id is not distinct from p_user_id
      and r.idempotency_key = p_key;
end;
$$;

create function public.complete_idempotency_key(
  p_id uuid,
  p_response_status integer,
  p_response_body jsonb
)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with updated as (
    update public.idempotency_records
      set status = 'completed',
          response_status = p_response_status,
          response_body = p_response_body
      where id = p_id and status = 'in_progress'
    returning 1
  )
  select exists (select 1 from updated);
$$;

create function public.release_idempotency_key(p_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with deleted as (
    delete from public.idempotency_records
      where id = p_id and status = 'in_progress'
    returning 1
  )
  select exists (select 1 from deleted);
$$;

revoke execute on function public.claim_idempotency_key(uuid, text, text, timestamptz) from public, anon, authenticated;
revoke execute on function public.complete_idempotency_key(uuid, integer, jsonb) from public, anon, authenticated;
revoke execute on function public.release_idempotency_key(uuid) from public, anon, authenticated;
grant execute on function public.claim_idempotency_key(uuid, text, text, timestamptz) to service_role;
grant execute on function public.complete_idempotency_key(uuid, integer, jsonb) to service_role;
grant execute on function public.release_idempotency_key(uuid) to service_role;
