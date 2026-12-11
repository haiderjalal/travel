# SafarNama --- System Architecture

## 1. Product scope

A Pakistan-first platform for: - Destination and attraction discovery -
Weather and travel advisories - Road routes and flight discovery -
Travel-agent/guide/jeep-provider profiles and availability - Activities
and event participation - Restaurants and local services - Fuel
stations, EV charging and home charging listings - Travel partners and
community forum - Reviews and moderation - Personal travel journal with
geotagged stories/photos/map route - AI trip assistant - Admin and
provider dashboards

## 2. High-level architecture

``` mermaid
flowchart TB
  U[Web / Mobile Browser] --> N[Next.js App Router]
  N --> AUTH[Supabase Auth]
  N --> API[Server Actions / Route Handlers]
  API --> DB[(Supabase PostgreSQL + PostGIS)]
  API --> ST[Supabase Storage]
  API --> EXT[Integration Adapters]
  EXT --> WX[Open-Meteo]
  EXT --> RT[OSRM / openrouteservice]
  EXT --> GEO[Geocoding Provider]
  EXT --> FL[Flight Search Provider]
  EXT --> AI[AI Provider]
  API --> RL[Shared Rate Limiter]
  API --> JOB[Background Jobs / Queue]
  JOB --> MAIL[Email / Notifications]
  JOB --> MEDIA[Image Processing]
  DB --> OBS[Logs / Metrics / Audit]
```

### Request flow

1.  Browser requests a Next.js route.
2.  Server authenticates user through Supabase Auth.
3.  Server validates input with Zod.
4.  Server applies rate limits and authorization.
5.  Repository/database operation runs under a least-privilege role and
    RLS.
6.  External providers are called only through server-side adapters.
7.  Responses are cached where safe and include freshness metadata.
8.  Audit events are written for sensitive actions.

## 3. Recommended repository layout

``` text
src/
  app/
    [locale]/
      (marketing)/
      (discovery)/
      destinations/[slug]/
      journal/
      community/
      activities/
      partners/
      dashboard/
      admin/
    api/v1/
  components/
    ui/
    layout/
    maps/
    forms/
    destination/
    journal/
  features/
    auth/
    destinations/
    weather/
    routing/
    providers/
    activities/
    journal/
    community/
    reviews/
    ai-assistant/
    admin/
  lib/
    supabase/
    auth/
    validation/
    rate-limit/
    i18n/
    observability/
    security/
  integrations/
    weather/
    routing/
    geocoding/
    flights/
    ai/
  server/
    repositories/
    services/
    policies/
  types/
  styles/
supabase/
  migrations/
  seed.sql
tests/
  unit/
  integration/
  e2e/
docs/
```

## 4. Core domain model

Use PostgreSQL as source of truth. Enable PostGIS. UUID primary keys.
All timestamps use `timestamptz`. Prices use `numeric(12,2)` plus ISO
currency code (PKR default).

### Identity and roles

-   `profiles`: `id` (PK/FK auth.users), `display_name`, `username`
    unique, `avatar_path`, `bio`, `preferred_locale`, `role`
    (user/provider/admin), `created_at`, `updated_at`.
-   `user_settings`: `user_id` PK, `theme`, `locale`,
    `privacy_defaults`, `notification_preferences`.
-   `user_blocks`: `blocker_id`, `blocked_id`, unique pair.
-   `admin_audit_logs`: actor, action, target type/id, metadata JSONB
    (no secrets), created_at.

Role escalation must never be allowed by profile self-update. Admin
roles should be managed by trusted server-side process/custom claims and
audited.

### Geography and destinations

-   `regions`: id, name_en, name_ur, parent_id, region_type.
-   `destinations`: id, region_id, slug unique, name_en, name_ur,
    description_en, description_ur, location geography(Point,4326),
    cover_media_path, status, published_at.
-   `attractions`: id, destination_id, names/descriptions, location
    geography(Point,4326), category, opening_hours JSONB, contact data,
    verification_status.
-   `destination_media`: id, destination_id, storage_path, alt_en,
    alt_ur, licence, attribution, sort_order.
-   `destination_tags`, `destination_tag_links`. Indexes: GiST on all
    geography columns; B-tree on slug/status/region; GIN where useful
    for search.

### Weather and travel advisories

-   `weather_snapshots`: id, location geography(Point,4326), provider,
    observed_at, forecast_for, payload JSONB, expires_at.
-   `travel_advisories`: id, destination_id nullable, geometry/geography
    nullable, severity, title/body localized, source_url, source_name,
    starts_at, ends_at, verified_at, status. Cache provider output with
    a TTL. Do not treat forecasts as guaranteed conditions.

### Routing and transport

-   `saved_routes`: id, user_id, origin geography, destination
    geography, mode (road/air), preference (shortest/fastest/scenic),
    provider, distance_m, duration_s, geometry, fetched_at, expires_at.
-   `route_waypoints`: id, route_id, sequence, location, label.
-   `transport_operators`: id, name, mode, contact, website,
    verification_status.
-   `flight_searches`: id, user_id nullable, origin_code,
    destination_code, depart_date, return_date nullable, provider,
    response_cache JSONB, fetched_at, expires_at. Flight search must use
    a licensed data provider or outbound booking links. Do not fabricate
    live schedules/fares.

### Providers, availability and bookings

-   `provider_profiles`: id, user_id, provider_type
    (agent/guide/jeep/driver/restaurant), business_name, description,
    phone, location, verification_status, response_sla.
-   `provider_services`: id, provider_id, title, description,
    base_price, currency, duration_minutes, capacity, active.
-   `availability_rules`: id, provider_id, weekday, start_time,
    end_time, timezone, effective_from, effective_until.
-   `availability_exceptions`: id, provider_id, starts_at, ends_at,
    status, reason.
-   `booking_requests`: id, customer_id, provider_id, service_id,
    starts_at, ends_at, party_size, status, quoted_price, currency,
    idempotency_key, request_hash.
-   `provider_reviews`: id, provider_id, author_id, booking_id nullable,
    rating, body, status. Use database constraints to prevent
    overlapping confirmed bookings (exclusion constraints where
    appropriate). Availability shown to users is provisional until
    confirmed.

### Activities and travel partners

-   `activities`: id, organizer_id, title, description, category,
    starts_at, ends_at, capacity, price, currency, location,
    meeting_point, visibility, status.
-   `activity_memberships`: id, activity_id, user_id, status, joined_at;
    unique(activity_id,user_id).
-   `travel_partner_posts`: id, user_id, origin, destination,
    departure_window, return_window, transport_mode, group_size,
    preferences, visibility, status.
-   `travel_partner_requests`: id, post_id, requester_id, status,
    created_at; unique(post_id,requester_id). Include report/block
    controls. Do not expose exact live location by default.

### Personal travel journal (signature module)

-   `trips`: id, user_id, title, story, started_on, ended_on, visibility
    (private/unlisted/public), cover_media_path, created_at, updated_at.
-   `trip_entries`: id, trip_id, author_id, title, story, visited_at,
    location geography(Point,4326), place_label, sort_order, visibility.
-   `trip_media`: id, entry_id, storage_path, media_type, caption,
    alt_text, sort_order, licence/ownership metadata.
-   `trip_collaborators`: trip_id, user_id, permission (viewer/editor),
    unique pair.
-   `trip_likes`: trip_id, user_id, unique pair. A public trip page
    renders a map with pins ordered by visit time and a route line.
    Private trips must never leak through map endpoints, search, OG
    metadata or storage URLs. Use signed URLs for private media. Add
    export/delete controls.

### Restaurants, fuel and charging

-   `local_places`: id, owner_provider_id nullable, category
    (restaurant/fuel/ev_charger/home_charging/other), name, description,
    location, phone, helpline, opening_hours, amenities JSONB,
    verification_status, last_verified_at.
-   `charging_connectors`: id, local_place_id, connector_type, power_kw,
    availability_status, price_per_kwh nullable.
-   `place_reports`: id, place_id, reporter_id, issue_type, details,
    status. Home charging locations must be explicitly opt-in and should
    not publish a private residence address without consent. Prefer
    approximate/public pickup point or owner-approved listing.

### Community and moderation

-   `forum_categories`: id, slug, name_en, name_ur.
-   `forum_topics`: id, category_id, author_id, title, body, status,
    created_at.
-   `forum_posts`: id, topic_id, author_id, body, status, created_at.
-   `content_reports`: id, reporter_id, target_type, target_id, reason,
    status.
-   `moderation_actions`: id, moderator_id, target_type, target_id,
    action, reason, created_at. Apply spam limits, content moderation
    workflow, block/mute and report functions.

### Reviews and saved content

-   `reviews`: id, author_id, target_type, target_id, rating, body,
    verification_state, status, created_at.
-   `saved_items`: id, user_id, target_type, target_id,
    unique(user_id,target_type,target_id).

### Integrations and idempotency

-   `idempotency_records`: id, user_id nullable, idempotency_key,
    request_hash, response_status, response_body, expires_at;
    unique(user_id,idempotency_key).
-   `integration_cache`: cache_key, provider, payload JSONB, fetched_at,
    expires_at.
-   `webhook_events`: provider, external_event_id, payload_hash,
    processed_at, status; unique(provider,external_event_id).

## 5. RLS policy strategy

Enable RLS on every exposed table. Default deny. Policies should be
authored per table and tested with at least: - anonymous user -
authenticated non-owner - owner - provider owner - moderator - admin

Policy principles: - Public users can read only published/public
destinations and public provider/place listings. - A user can
read/update their own profile fields, but cannot change role or
verification state. - Trip owner can CRUD their private trips and
entries. Public trips are readable by everyone; unlisted trips only by
share token/capability; collaborators by permission. - Private trip
media storage policies must mirror trip visibility and ownership. -
Booking customer sees own bookings; provider sees bookings assigned to
them; other providers/users see nothing. - Provider availability rules
are public only to the degree needed to show slots; internal
exceptions/notes remain protected. - Forum content visibility follows
topic status and category rules. Moderation records are staff-only. -
Admin access must be enforced with trusted claims and server checks, not
a client-editable `profiles.role`. - Service role bypasses RLS; use only
in trusted server code, never browser. - Avoid broad `USING (true)`
policies on private tables. Create automated RLS tests for every
sensitive table.

## 6. API and service boundaries

Public API namespace: `/api/v1`.

Suggested routes: - `GET /destinations`, `GET /destinations/:slug` -
`GET /destinations/:id/weather` - `POST /routes/preview` -
`GET /providers`, `GET /providers/:id/availability` -
`POST /booking-requests`, `GET /me/bookings` - `GET /activities`,
`POST /activities`, `POST /activities/:id/join` -
`GET /journal/:username/:slug`, `POST /trips`,
`POST /trips/:id/entries` - `GET /local-places`,
`POST /local-places/:id/report` - `GET /travel-partners`,
`POST /travel-partners`, `POST /travel-partners/:id/request` -
`GET /community/topics`, `POST /community/topics` -
`POST /ai/itinerary` - `/admin/*` protected server-side

Keep business logic in service modules, not route handlers. Use provider
interfaces so integrations can be replaced.

## 7. Weather integration

Use Open-Meteo for prototype and eligible non-commercial use. It
provides JSON forecast data without an API key. The free hosted API has
usage and commercial restrictions; the current terms distinguish
non-commercial access from paid commercial plans. Therefore: - Do not
assume free access is suitable for a monetized public launch. - Check
current licence, pricing and quota before launch. - Cache per
location/grid cell; avoid a request for every page view. - Show provider
attribution and forecast timestamp. - Build `WeatherProvider` interface
and allow a paid plan or self-hosted deployment later.

Example adapter request:
`GET https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&timezone=auto`

## 8. Routing and maps

-   MapLibre GL JS for interactive maps.
-   Use a tile provider with an explicit production licence/SLA or
    self-hosted tiles. OpenStreetMap data is open, but the community
    tile servers have a usage policy and are not a free unlimited
    production tile API.
-   Road route adapter: OSRM (self-host or permitted hosted instance) or
    openrouteservice (check API limits/plan).
-   Compare route profiles: shortest distance, fastest estimated time,
    optional scenic route only when supported.
-   Display route provider, timestamp, distance and duration.
-   Road closures/traffic are not included unless a live source is
    integrated.
-   Air mode: use a licensed flight-search API or clearly label outbound
    search links; no flight route should be presented as a bookable
    flight without schedules/provider data.
-   Use PostGIS for nearby search and map viewport queries; use bounding
    boxes and clustering for dense pins.
-   Use geocoding provider with caching and attribution.

## 9. Design system direction

### Concept A --- "Northern Escape"

Premium editorial travel feel: - Deep pine `#123B35` - Glacier teal
`#4FA99A` - Mist `#EAF2EF` - Warm sand `#DCC9A5` - Ink `#172321` -
Accent amber `#E5A84B` Use cinematic landscape imagery, large
serif-style display headings, restrained cards, soft gradients and
map-first trip storytelling.

### Concept B --- "Safar Pop"

Energetic, community-led and modern: - Midnight navy `#14213D` -
Adventure orange `#FCA311` - Sky `#70C1E8` - Cloud `#F6F8FB` - Slate
`#334155` - Emerald `#2A9D8F` Use bold typography, vivid destination
chips, playful route graphics, rounded cards, badges and lively
illustrations.

Do not finalize one brand until the owner chooses. Keep tokens
centralized and support dark/light themes. Validate contrast for all
text and controls.

### Signature home page

-   Hero: optimized mountain panorama with subtle birds/cloud/vehicle
    movement; static fallback.
-   Destination rail: active destination changes the
    backdrop/image/illustration, but avoid heavy full-page repaint.
-   Feature blocks: Explore, Weather, Route Planner, Travel Journal,
    Activities, Travel Partners.
-   Journal preview: interactive route map with real example content and
    a privacy-safe demo.
-   Urdu/English toggle and theme switch visible and accessible.

## 10. Security, reliability and scale

-   Shared rate limiter (Redis/Upstash or edge provider) with
    route-specific limits.
-   API quotas and per-user caps for AI, geocoding, route calls and
    uploads.
-   Idempotency for bookings, joins, payment webhooks and retryable
    creates.
-   Database pooler and connection limits; avoid one DB connection per
    request.
-   Read replicas/caching only when metrics justify them.
-   CDN and image transformation; background jobs for slow work.
-   Backups, point-in-time recovery and tested restore procedure.
-   Load test with 10k simulated concurrent clients in stages; watch
    p95/p99, DB saturation, queue lag, 429s and provider quotas.
-   Add abuse controls for spam, fake listings, fake reviews and partner
    harassment.

## 11. Phased delivery

Phase 0: repository, design tokens, auth, schema foundation, RLS, CI.
Phase 1: destination discovery + journal MVP + map. Phase 2: weather +
road route planner. Phase 3: provider profiles + availability + booking
requests. Phase 4: activities + travel partners + reviews. Phase 5:
community + local places + fuel/EV/jeep listings. Phase 6: AI
assistant + admin analytics + advanced scale hardening.
