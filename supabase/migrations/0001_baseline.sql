-- 0001_baseline.sql
-- Purpose: shared database foundation. No product tables yet.
--   * PostGIS for geography columns and GiST indexes (architecture.md section 4).
--   * A reusable updated_at trigger so every table keeps UTC audit timestamps
--     (instructions.md: created_at/updated_at with timestamptz).
-- Reversible: drop the trigger function and extension if no table depends on them.

create extension if not exists postgis with schema extensions;

-- Keeps updated_at accurate on every UPDATE. Uses the database clock (UTC) so
-- clients cannot set the timestamp.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

comment on function public.set_updated_at() is
  'BEFORE UPDATE trigger helper: stamps updated_at with the database UTC clock.';
