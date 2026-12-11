-- Destination listing called through Supabase RPC with the service-role key.
-- The service role bypasses row-level security, so the published-only rule is
-- enforced here, in the single function that every listing query goes through.

create function public.matching_published_destinations(p_query text, p_region_slug text)
returns table (
  destination_id uuid,
  slug text,
  name_en text,
  name_ur text,
  region_slug text,
  region_name_en text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select d.id, d.slug, d.name_en, d.name_ur, r.slug, r.name_en
  from public.destinations d
  join public.regions r on r.id = d.region_id
  where d.status = 'published'
    and (p_query is null or d.name_en ilike p_query escape '\' or d.name_ur ilike p_query escape '\')
    and (p_region_slug is null or r.slug = p_region_slug);
$$;

create function public.list_published_destinations(
  p_query text,
  p_region_slug text,
  p_page_size integer,
  p_offset integer
)
returns table (
  destination_id uuid,
  slug text,
  name_en text,
  name_ur text,
  region_slug text,
  region_name_en text
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if p_page_size < 1 or p_page_size > 48 or p_offset < 0 then
    raise exception 'Page bounds are out of range' using errcode = '22023';
  end if;

  return query
    select m.destination_id, m.slug, m.name_en, m.name_ur, m.region_slug, m.region_name_en
    from public.matching_published_destinations(p_query, p_region_slug) m
    order by m.name_en, m.slug
    limit p_page_size offset p_offset;
end;
$$;

create function public.count_published_destinations(p_query text, p_region_slug text)
returns bigint
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*) from public.matching_published_destinations(p_query, p_region_slug);
$$;

revoke execute on function public.matching_published_destinations(text, text) from public, anon, authenticated;
revoke execute on function public.list_published_destinations(text, text, integer, integer) from public, anon, authenticated;
revoke execute on function public.count_published_destinations(text, text) from public, anon, authenticated;
grant execute on function public.matching_published_destinations(text, text) to service_role;
grant execute on function public.list_published_destinations(text, text, integer, integer) to service_role;
grant execute on function public.count_published_destinations(text, text) to service_role;
