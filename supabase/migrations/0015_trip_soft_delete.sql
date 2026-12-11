-- Soft delete for trips. The function runs with the owner's rights so it can
-- stamp the row, and it checks ownership itself in the WHERE clause, so it can
-- only ever touch the caller's own trip. The timestamp is set by the database.
-- Returns false when the trip is missing, already deleted, or not the caller's.
-- Row-level policies then hide the deleted trip and its entries from every view.

create function public.soft_delete_trip(p_trip_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.trips
  set deleted_at = now()
  where id = p_trip_id
    and owner_id = (select auth.uid())
    and deleted_at is null;

  get diagnostics v_count = row_count;
  return v_count = 1;
end;
$$;

revoke execute on function public.soft_delete_trip(uuid) from public, anon;
grant execute on function public.soft_delete_trip(uuid) to authenticated;
