-- Storage buckets for media. Public media is readable by anyone; private media
-- is never readable by clients and is served only through short-lived signed URLs.
-- Uploads go through trusted server code, which validates type and size first,
-- so clients get no insert, update or delete policy on any bucket.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('public-media', 'public-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('private-media', 'private-media', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Anyone, including anonymous visitors, may read objects in the public bucket.
-- No policy exists for private-media, so the default deny applies to clients.
create policy "public_media_read"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'public-media');
