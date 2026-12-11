-- Trips, ordered entries and entry photos. Owner-only access for now: public and
-- unlisted reads wait for the owner's decision on exact versus coarsened entry
-- locations. Collaborators arrive with T036.

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text check (char_length(description) <= 5000),
  start_date date,
  end_date date,
  visibility text not null default 'private' check (visibility in ('private', 'unlisted', 'public')),
  -- Random, hard-to-guess token for unlisted links. 122 random bits from gen_random_uuid().
  share_token text not null unique default replace(gen_random_uuid()::text, '-', '') check (char_length(share_token) = 32),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint trips_dates_in_order check (start_date is null or end_date is null or end_date >= start_date)
);

create index trips_owner_id_idx on public.trips (owner_id);

create table public.trip_entries (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  position integer not null check (position >= 0),
  title text not null check (char_length(title) between 1 and 120),
  story text check (char_length(story) <= 5000),
  occurred_at timestamptz,
  location extensions.geography (Point, 4326),
  activity text check (char_length(activity) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trip_entries_position_unique unique (trip_id, position)
);

create index trip_entries_location_idx on public.trip_entries using gist (location);

create table public.trip_media (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.trip_entries (id) on delete cascade,
  storage_path text not null unique check (char_length(storage_path) between 1 and 300),
  alt_text text not null check (char_length(alt_text) between 1 and 250),
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now()
);

create trigger trips_set_updated_at before update on public.trips
  for each row execute function public.set_updated_at();
create trigger trip_entries_set_updated_at before update on public.trip_entries
  for each row execute function public.set_updated_at();

alter table public.trips enable row level security;
alter table public.trip_entries enable row level security;
alter table public.trip_media enable row level security;

revoke all on public.trips, public.trip_entries, public.trip_media from anon, authenticated;
grant select, insert, update, delete on public.trips, public.trip_entries, public.trip_media to authenticated;

create policy trips_owner_all on public.trips
  for all to authenticated
  using (owner_id = (select auth.uid()) and deleted_at is null)
  with check (owner_id = (select auth.uid()));

create policy trip_entries_owner_all on public.trip_entries
  for all to authenticated
  using (exists (
    select 1 from public.trips t
    where t.id = trip_entries.trip_id
      and t.owner_id = (select auth.uid())
      and t.deleted_at is null
  ))
  with check (exists (
    select 1 from public.trips t
    where t.id = trip_entries.trip_id
      and t.owner_id = (select auth.uid())
  ));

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
  with check (exists (
    select 1
    from public.trip_entries e
    join public.trips t on t.id = e.trip_id
    where e.id = trip_media.entry_id
      and t.owner_id = (select auth.uid())
  ));
