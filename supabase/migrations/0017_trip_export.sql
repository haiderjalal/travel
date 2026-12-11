-- Export of the caller's own live trips as one JSON document. Runs with the
-- caller's rights (security invoker), so row-level policies decide what is
-- included. Share tokens are left out because they grant access to a trip.
-- Photos appear as storage references and alt text, never file contents.

create function public.export_own_trips()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', t.id,
      'title', t.title,
      'description', t.description,
      'startDate', t.start_date,
      'endDate', t.end_date,
      'visibility', t.visibility,
      'createdAt', t.created_at,
      'updatedAt', t.updated_at,
      'entries', coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'id', e.id,
            'position', e.position,
            'title', e.title,
            'story', e.story,
            'activity', e.activity,
            'occurredAt', e.occurred_at,
            'latitude', extensions.st_y(e.location::extensions.geometry),
            'longitude', extensions.st_x(e.location::extensions.geometry),
            'photos', coalesce((
              select jsonb_agg(
                jsonb_build_object(
                  'storagePath', m.storage_path,
                  'altText', m.alt_text,
                  'sortOrder', m.sort_order
                ) order by m.sort_order
              )
              from public.trip_media m
              where m.entry_id = e.id
            ), '[]'::jsonb)
          ) order by e.position
        )
        from public.trip_entries e
        where e.trip_id = t.id
      ), '[]'::jsonb)
    ) order by t.created_at desc
  ), '[]'::jsonb)
  from public.trips t
  where t.deleted_at is null;
$$;

revoke execute on function public.export_own_trips() from public, anon;
grant execute on function public.export_own_trips() to authenticated;
