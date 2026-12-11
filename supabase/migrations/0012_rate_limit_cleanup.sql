-- Removes expired rate-limit counters in bounded batches, so a large backlog
-- never locks the table for long. Safe to run repeatedly. Only the service role
-- may execute it.

create function public.delete_expired_rate_limit_counters(p_batch_size integer)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  if p_batch_size < 1 or p_batch_size > 10000 then
    raise exception 'Batch size is out of range' using errcode = '22023';
  end if;

  delete from public.rate_limit_counters
  where key in (
    select c.key
    from public.rate_limit_counters c
    where c.expires_at <= now()
    order by c.expires_at
    limit p_batch_size
  );

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke execute on function public.delete_expired_rate_limit_counters(integer) from public, anon, authenticated;
grant execute on function public.delete_expired_rate_limit_counters(integer) to service_role;
