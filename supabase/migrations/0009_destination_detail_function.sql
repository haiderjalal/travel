-- Destination detail returned as one JSON document, so the page needs a single
-- RPC call. The service role bypasses row-level security, so the published-only
-- rule is enforced here: a draft or unknown slug returns no row.

create function public.get_published_destination_detail(p_slug text)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'id', d.id,
    'slug', d.slug,
    'nameEn', d.name_en,
    'nameUr', d.name_ur,
    'descriptionEn', d.description_en,
    'descriptionUr', d.description_ur,
    'latitude', extensions.st_y(d.location::extensions.geometry),
    'longitude', extensions.st_x(d.location::extensions.geometry),
    'publishedAt', d.published_at,
    'region', jsonb_build_object('slug', r.slug, 'nameEn', r.name_en, 'nameUr', r.name_ur),
    'attractions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id,
        'nameEn', a.name_en,
        'nameUr', a.name_ur,
        'descriptionEn', a.description_en,
        'descriptionUr', a.description_ur,
        'category', a.category,
        'openingHours', a.opening_hours,
        'contactPhone', a.contact_phone,
        'contactWebsite', a.contact_website,
        'verificationStatus', a.verification_status
      ) order by a.name_en, a.id)
      from public.attractions a
      where a.destination_id = d.id
    ), '[]'::jsonb),
    'media', coalesce((
      select jsonb_agg(jsonb_build_object(
        'storagePath', m.storage_path,
        'altEn', m.alt_en,
        'altUr', m.alt_ur,
        'licence', m.licence,
        'attribution', m.attribution
      ) order by m.sort_order, m.id)
      from public.destination_media m
      where m.destination_id = d.id
    ), '[]'::jsonb),
    'tags', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', t.slug,
        'nameEn', t.name_en,
        'nameUr', t.name_ur
      ) order by t.slug)
      from public.destination_tag_links l
      join public.destination_tags t on t.id = l.tag_id
      where l.destination_id = d.id
    ), '[]'::jsonb)
  )
  from public.destinations d
  join public.regions r on r.id = d.region_id
  where d.slug = p_slug
    and d.status = 'published';
$$;

revoke execute on function public.get_published_destination_detail(text) from public, anon, authenticated;
grant execute on function public.get_published_destination_detail(text) to service_role;
