-- Public trips are readable by anyone, with exact entry locations, as the owner
-- chose. Unlisted trips are never readable by listing; they are served only by
-- get_shared_trip, which requires the trip's random share token. Private trips
-- remain owner-only. Entry photos stay private until signed URLs arrive (T032).

create policy trips_public_read on public.trips
  for select to anon, authenticated
  using (visibility = 'public' and deleted_at is null);

create policy trip_entries_public_read on public.trip_entries
  for select to anon, authenticated
  using (exists (
    select 1 from public.trips t
    where t.id = trip_entries.trip_id
      and t.visibility = 'public'
      and t.deleted_at is null
  ));

grant select on public.trips, public.trip_entries to anon;

-- Security definer, so it can read by token; the filter below is the only access
-- path for unlisted trips. Returns null unless the token matches a live trip that
-- is unlisted or public. The owner is deliberately not returned.
create function public.get_shared_trip(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', t.id,
    'title', t.title,
    'description', t.description,
    'startDate', t.start_date,
    'endDate', t.end_date,
    'visibility', t.visibility,
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id,
        'position', e.position,
        'title', e.title,
        'story', e.story,
        'occurredAt', e.occurred_at,
        'activity', e.activity,
        'latitude', extensions.st_y(e.location::extensions.geometry),
        'longitude', extensions.st_x(e.location::extensions.geometry)
      ) order by e.position)
      from public.trip_entries e
      where e.trip_id = t.id
    ), '[]'::jsonb)
  )
  from public.trips t
  where t.share_token = p_token
    and t.visibility in ('unlisted', 'public')
    and t.deleted_at is null;
$$;

revoke execute on function public.get_shared_trip(text) from public;
grant execute on function public.get_shared_trip(text) to anon, authenticated;
