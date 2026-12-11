-- Destinations: regions, destinations, attractions, media and tags.
-- Public visitors see only published destinations and what belongs to them.
-- All writes go through trusted server code (service role); clients get no write rights.

create table public.regions (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.regions (id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 2 and 80),
  name_en text not null check (char_length(name_en) between 1 and 120),
  name_ur text check (char_length(name_ur) between 1 and 120),
  region_type text not null check (region_type in ('country', 'province', 'district', 'area')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.destinations (
  id uuid primary key default gen_random_uuid(),
  region_id uuid not null references public.regions (id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 2 and 80),
  name_en text not null check (char_length(name_en) between 1 and 120),
  name_ur text check (char_length(name_ur) between 1 and 120),
  description_en text check (char_length(description_en) <= 5000),
  description_ur text check (char_length(description_ur) <= 5000),
  location extensions.geography (Point, 4326) not null,
  cover_media_path text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A published destination must record when it was published.
  constraint destinations_published_has_timestamp
    check (status <> 'published' or published_at is not null)
);

create table public.attractions (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid not null references public.destinations (id) on delete cascade,
  name_en text not null check (char_length(name_en) between 1 and 120),
  name_ur text check (char_length(name_ur) between 1 and 120),
  description_en text check (char_length(description_en) <= 3000),
  description_ur text check (char_length(description_ur) <= 3000),
  location extensions.geography (Point, 4326),
  category text not null check (char_length(category) between 1 and 40),
  opening_hours jsonb not null default '{}'::jsonb check (jsonb_typeof(opening_hours) = 'object'),
  contact_phone text check (char_length(contact_phone) <= 30),
  contact_website text check (char_length(contact_website) <= 300),
  verification_status text not null default 'unverified' check (verification_status in ('unverified', 'verified')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.destination_media (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid not null references public.destinations (id) on delete cascade,
  storage_path text not null unique check (char_length(storage_path) between 1 and 300),
  alt_en text not null check (char_length(alt_en) between 1 and 250),
  alt_ur text check (char_length(alt_ur) between 1 and 250),
  -- Every image must declare its licence and attribution (CLAUDE: licensed media only).
  licence text not null check (char_length(licence) between 1 and 120),
  attribution text check (char_length(attribution) <= 240),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.destination_tags (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en text not null check (char_length(name_en) between 1 and 60),
  name_ur text check (char_length(name_ur) between 1 and 60)
);

create table public.destination_tag_links (
  destination_id uuid not null references public.destinations (id) on delete cascade,
  tag_id uuid not null references public.destination_tags (id) on delete cascade,
  primary key (destination_id, tag_id)
);

create trigger regions_set_updated_at before update on public.regions
  for each row execute function public.set_updated_at();
create trigger destinations_set_updated_at before update on public.destinations
  for each row execute function public.set_updated_at();
create trigger attractions_set_updated_at before update on public.attractions
  for each row execute function public.set_updated_at();

-- Indexes: spatial lookups need GiST; foreign keys and filters need B-tree.
create index destinations_location_idx on public.destinations using gist (location);
create index attractions_location_idx on public.attractions using gist (location);
create index destinations_region_id_idx on public.destinations (region_id);
create index destinations_status_idx on public.destinations (status);
create index attractions_destination_id_idx on public.attractions (destination_id);
create index destination_media_destination_id_idx on public.destination_media (destination_id);
create index destination_tag_links_tag_id_idx on public.destination_tag_links (tag_id);

-- Row-level security: deny by default, then expose only public data.
alter table public.regions enable row level security;
alter table public.destinations enable row level security;
alter table public.attractions enable row level security;
alter table public.destination_media enable row level security;
alter table public.destination_tags enable row level security;
alter table public.destination_tag_links enable row level security;

revoke all on public.regions, public.destinations, public.attractions,
  public.destination_media, public.destination_tags, public.destination_tag_links
  from anon, authenticated;
grant select on public.regions, public.destinations, public.attractions,
  public.destination_media, public.destination_tags, public.destination_tag_links
  to anon, authenticated;

create policy "regions_read_all" on public.regions
  for select to anon, authenticated using (true);

create policy "destinations_read_published" on public.destinations
  for select to anon, authenticated using (status = 'published');

create policy "attractions_read_when_destination_published" on public.attractions
  for select to anon, authenticated
  using (exists (
    select 1 from public.destinations d
    where d.id = attractions.destination_id and d.status = 'published'
  ));

create policy "destination_media_read_when_published" on public.destination_media
  for select to anon, authenticated
  using (exists (
    select 1 from public.destinations d
    where d.id = destination_media.destination_id and d.status = 'published'
  ));

create policy "destination_tags_read_all" on public.destination_tags
  for select to anon, authenticated using (true);

create policy "destination_tag_links_read_when_published" on public.destination_tag_links
  for select to anon, authenticated
  using (exists (
    select 1 from public.destinations d
    where d.id = destination_tag_links.destination_id and d.status = 'published'
  ));
