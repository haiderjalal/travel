-- Trip photos are uploaded straight from the browser to the private bucket. Files
-- live under "<trip_id>/<file>", and only the trip's owner may write, read or
-- remove objects there. A photo record may point only at an object that exists
-- in the trip's own folder, so a visitor cannot attach someone else's file.
--
-- Not enforced here: the file's real type and size. Uploads are checked only by
-- the bucket's declared MIME list and size cap. Byte-level verification runs
-- after upload and must happen before a photo is shown (see T032 notes).

create policy trip_photos_owner_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'private-media'
    and exists (
      select 1 from public.trips t
      where t.id::text = split_part(name, '/', 1)
        and t.owner_id = (select auth.uid())
        and t.deleted_at is null
    )
  );

create policy trip_photos_owner_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'private-media'
    and exists (
      select 1 from public.trips t
      where t.id::text = split_part(name, '/', 1)
        and t.owner_id = (select auth.uid())
        and t.deleted_at is null
    )
  );

create policy trip_photos_owner_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'private-media'
    and exists (
      select 1 from public.trips t
      where t.id::text = split_part(name, '/', 1)
        and t.owner_id = (select auth.uid())
        and t.deleted_at is null
    )
  );

-- A photo record must point at an object in its own trip's folder, and that object
-- must already exist. Replaces the owner policy from migration 0013.
drop policy trip_media_owner_all on public.trip_media;

create policy trip_media_owner_all on public.trip_media
  for all to authenticated
  using (exists (
    select 1
    from public.trip_entries e
    join public.trips t on t.id = e.trip_id
    where e.id = trip_media.entry_id
      and t.owner_id = (select auth.uid())
      and t.deleted_at is null
  ))
  with check (
    exists (
      select 1
      from public.trip_entries e
      join public.trips t on t.id = e.trip_id
      where e.id = trip_media.entry_id
        and t.owner_id = (select auth.uid())
    )
    and split_part(trip_media.storage_path, '/', 1) = (
      select e.trip_id::text from public.trip_entries e where e.id = trip_media.entry_id
    )
    and exists (
      select 1 from storage.objects o
      where o.bucket_id = 'private-media'
        and o.name = trip_media.storage_path
    )
  );
