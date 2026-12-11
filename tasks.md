# SafarNama --- Ordered Implementation Backlog

Status legend: `[ ]` not started, `[x]` complete, `[!]` blocked.
Complete tasks in order unless a dependency is explicitly satisfied.

## Phase 0 --- Foundation and decisions

-   [x] T000 Inspect repository, framework versions, package manager and
    existing code. Do not overwrite working code.
    -   Result: docs-only repository. No `package.json`, no app code, no
        git repository, no lockfile. Node 26.14.0, npm 11.21.3 and pnpm
        12.28.0 are installed. npm was chosen as the package manager in T003.
-   [x] T001 Confirm brand direction (Northern Escape or Safar Pop),
    project name and domain availability.
    -   Result: Northern Escape chosen (ADR-0001). Working name "SafarNama".
        OPEN: domain and trademark availability not yet checked (required
        before public launch, not before build).
-   [x] T002 Create architecture decision records for hosting, map
    tiles, routing, flight data, rate limiting and email.
    -   Result: `docs/decisions.md` created. Hosting, tiles, routing, flights,
        rate limiting and email are Proposed and need owner approval.
-   [x] T003 Initialize/align Next.js App Router + TypeScript strict +
    Tailwind + lint/typecheck/test scripts.
    -   Result: Next.js 16.5.1 scaffold with npm. Scripts: dev, build,
        start, lint, typecheck, test. `npm run lint`, `typecheck`, `test`
        and `build` all pass.
-   [x] T004 Add `.env.example`, secret-handling rules and environment
    validation.
    -   Result: `.env.example` added (tracked via `.gitignore` exception).
        Zod validation for `APP_BASE_URL` in `src/lib/env/serverEnv.ts`, with
        5 passing unit tests. Other variables get validation when first used.
-   [x] T005 Add CI for lint, typecheck, unit tests and production
    build.
    -   Result: `.github/workflows/ci.yml` runs `npm ci`, lint, typecheck,
        test and build on pull requests and pushes to main. Not yet run on
        GitHub; first run verifies it.
-   [x] T006 Add app shell, responsive navigation, theme tokens and
    light/dark mode.
    -   Result: header with mobile `<details>` menu (works without JS),
        footer, Northern Escape tokens for light and dark, theme toggle that
        remembers the choice and avoids a flash on load. Contrast of every
        token pair is tested (WCAG AA). Home page complete: hero with a
        decorative SVG silhouette (no photos yet), six feature cards marked
        "Coming soon", and a labelled sample journal route. Checked in a
        desktop browser and at 375px (English, Urdu, light and dark). 768px
        is not yet checked.
-   [x] T007 Add English/Urdu locale routing, RTL foundation and
    translation dictionaries.
    -   Result: `/en` and `/ur` routes; `/` redirects to `/en`; unknown
        locales return 404. Urdu sets `dir="rtl"`. Dictionaries are typed,
        and a test enforces identical keys in both languages. Browser
        language detection is not yet implemented.
-   [ ] T008 Configure Supabase local/dev project, migrations and
    generated database types.
    -   Partial: `supabase/migrations/0001_baseline.sql` (PostGIS and
        updated_at trigger) and `supabase/seed.sql` written. Supabase CLI
        config created (`supabase/config.jsonc`). The baseline migration was
        run on embedded PostgreSQL with PostGIS 3.7 and the trigger works. NOT
        yet applied to the Supabase project (awaiting owner go-ahead). Generated
        types pending the project.

## Phase 1 --- Auth, database and security foundation

-   [x] T010 Implement Supabase SSR auth helpers and protected route
    patterns.
    -   Result: browser and server Supabase clients (publishable key only),
        `getCurrentUser()` using `getUser()`, and a `requireUser({ signInPath })`
        redirect guard. Env validated in `src/lib/env/publicEnv.ts`. No protected
        page exists yet because there is no sign-in page; add it with the account
        feature.
-   [x] T011 Create profiles and user settings schema with safe profile
    update policy.
    -   Result: `supabase/migrations/0002_profiles.sql` with auto-creation on
        sign-up, column-limited updates, and no client insert or delete. NOT
        applied to any project (awaiting owner go-ahead). User settings table
        deferred until the settings page is designed.
-   [x] T012 Create role/permission model; prevent self-promotion; audit
    admin grants.
    -   Result: `supabase/migrations/0004_roles_and_audit.sql`. Roles live in
        `user_roles` (user, provider, admin), separate from profiles. Every new
        user starts as `user`. Clients can read only their own role and cannot
        write it. `current_user_has_role()` helper for future policies.
        `admin_audit_logs` is append-only (update and delete blocked by trigger).
        NOT applied to any project. Server-side grant function and the
        `moderator` role are open questions (see the architecture doc's test
        matrix, which names moderator but the role list does not).
-   [~] T013 Enable RLS and write positive/negative RLS tests for
    identity tables.
    -   Partial: 12 profile RLS tests run against the real migrations on
        in-process PostgreSQL (`tests/integration/profilesRls.test.ts`), and
        the role and audit tables have their own RLS suite
        (`tests/integration/roles.rls.test.ts`). The identity tables are
        covered; policies for later tables are still to come.
        `tests/integration/rlsCoverage.test.ts` fails if any public table has
        RLS off, and lists every table so a new one must be added on purpose.
-   [x] T014 Configure Storage buckets and private/public media
    policies.
    -   Result: migration 0005 creates `public-media` (anonymous read) and
        `private-media` (no client access), both capped at 5 MB and limited to
        JPEG, PNG and WebP. Tested on in-process PostgreSQL in
        `tests/integration/storageBuckets.rls.test.ts`. Signed URLs for private
        media are built with the media tasks (T032), not here.
-   [~] T015 Add shared rate limiter abstraction and tests.
    -   Partial: fixed-window `createRateLimiter` over a `RateLimitStore`
        interface, key builder (user ID first, then normalised IP), and
        validation of limits and windows. Unit tests cover limits, window reset
        and key isolation. The test-only in-memory store must never be used in
        production.
        Shared store: `createRpcRateLimitStore` uses migration 0011, an atomic
        counter in the Supabase database, so instances share one count. It is an
        choice, approved by the owner, to avoid a new vendor. Upstash/Redis
        is not adopted; it stays available behind the same interface. Integration tests cover counting, window reset, key
        isolation, input bounds, client denial and the limiter end to end.
        Cleanup: migration 0012 and `deleteExpiredRateLimitCounters` delete
        expired counters in bounded batches, tested. Not done: scheduling the
        cleanup, which needs a cron setting and a secret, so it awaits approval.
-   [x] T016 Add structured logging, request IDs and error monitoring
    hooks.
    -   Result: JSON logger with levels, child bindings and error
        serialisation without stack traces; redacts credential and personal
        data fields; `resolveRequestId` accepts only well-formed incoming IDs;
        `setErrorReporter` hook (default logs nothing; vendor not chosen).
        Covered by unit tests. Log-level configuration waits for an approved
        env variable.
-   [x] T017 Add idempotency utility/table and concurrency tests.
    -   Result: `idempotency_records` table (migration 0003) with a unique key
        per user, the `runIdempotent` utility, and RPC functions (migration
        0007). Integration tests cover replay, key reuse with a different
        payload, per-user isolation, release after failure, a ten-request race
        that runs the handler once, and client denial.

## Phase 2 --- Destinations and discovery

-   [x] T020 Create regions, destinations, attractions, tags and media
    schema.
    -   Result: `supabase/migrations/0006_destinations.sql`. PostGIS locations
        with GiST indexes; destinations have draft, published and archived status,
        and a published destination must have a publish time. Every image needs
        alt text and a licence. Public visitors see only published destinations
        and their attractions, media and tags. Clients cannot write. Tested
        on in-process PostgreSQL. NOT applied to any project. Assumptions to
        confirm: region types (country, province, district, area), and attractions
        are shown publicly whatever their verification status (the status is
        returned so the UI can label it).
-   [ ] T021 Add seed data for a small curated Pakistan destination set
    with verified source metadata.
-   [~] T022 Build destination listing/search/filter pages with
    pagination.
    -   Partial: data layer done. `destinationListQuerySchema` bounds the
        page size (max 48) and validates the region slug and search text.
        `createDestinationRepository.listPublished` returns published
        destinations only, with search (LIKE wildcards escaped), region filter,
        name ordering and pagination. The query runs in the database as
        `list_published_destinations` and `count_published_destinations`
        (migration 0008) and is called over RPC with the service-role key.
        123 tests pass, including PostgreSQL tests for visibility, pagination,
        filters and literal `%` search.
        Page built: `/[locale]/destinations` with search, pagination, an empty
        state, a loading skeleton and English/Urdu labels (the Urdu is a draft
        that needs review). `parseDestinationListQuery` falls back to the first
        page for invalid parameters. The page reads through the service-role
        RPC layer, so it needs `SUPABASE_SERVICE_ROLE_KEY` at runtime. The build
        does not call the database, so the live page is NOT yet verified.
        Not built: region filter in the UI, and links to destination detail
        pages (T023). 320 tests pass.
-   [~] T023 Build destination detail page with attractions, contact
    details and map.
    -   Partial: data layer done. `get_published_destination_detail`
        (migration 0009) returns one JSON document with coordinates, region,
        attractions, media and tags. Drafts and unknown slugs return nothing.
        `getPublishedDestinationDetail` validates the slug and the response
        shape. Attractions are shown whatever their verification status, which
        is returned so the page can label them. This is the assumption from
        T020 still awaiting confirmation.
    -   Page built: `/[locale]/destinations/[slug]` with name, region, description,
        tags and attractions. Each attraction says in words whether it is verified.
        Website links render only for http or https addresses (`toSafeExternalUrl`),
        so a stored `javascript:` address is never a link. Unknown or unpublished
        slugs return the not-found page. Listing cards now link here. 326 tests pass.
    -   NOT built: the map (blocked on the tile provider decision, T043), media
        images (needs the public media URL configured at runtime), and opening
        hours (the stored format is not yet decided). The live page is NOT yet
        verified against the database (see T022).
-   [~] T024 Add admin CRUD and publishing workflow for destinations.
    -   Partial: admin foundation done. Migration 0010 adds `user_has_role`
        and `record_admin_audit`, both callable only by the service role.
        `assertAdmin` is the server-side admin check, and `recordAdminAudit`
        validates entries (flat metadata only) before appending to the
        append-only audit log. 139 tests pass. NOT built: destination CRUD,
        the publish/archive workflow and admin screens. Decided (ADR-0013): the
        admin role is granted by the owner through SQL only.
-   [ ] T025 Add image optimization, alt text and licensed-media
    metadata.
    -   Partial: `destinationMediaInputSchema` requires alt text and a licence,
        and restricts storage paths to lowercase JPEG, PNG and WebP paths
        without traversal. `buildPublicMediaUrl` builds the public storage URL.
        `next.config.ts` allows next/image to optimise images from the Supabase
        storage host. 160 tests pass.
        Done since: the detail page shows a photo gallery (`DestinationGallery`)
        using next/image. Each photo has its alt text (Urdu when available), licence
        and credit. `toPublicMediaUrl` drops any stored path that fails the rules,
        instead of breaking the page. 329 tests pass.
        NOT done: uploads and the admin workflow for adding photos (T024). The
        gallery needs NEXT_PUBLIC_SUPABASE_URL at build time for next/image to
        allow the Supabase host, which is not yet verified on a deployed build.
-   [~] T026 Add destination search tests, responsive tests and RLS
    tests.
    -   Partial: integration tests cover search by English and Urdu name,
        literal `%` search, region filter, unknown region, pagination totals,
        and that drafts and archived destinations never appear in listing or
        detail. Clients are denied the listing and detail functions. 165 tests
        pass. NOT done: responsive and browser tests, which need the pages.

## Phase 3 --- Signature Travel Journal

-   [~] T030 Create trips, entries, media and collaborator schema.
    -   Partial: migration 0013 creates `trips` (visibility private, unlisted or
        public; random share token; soft delete; date order check),
        `trip_entries` (unique position per trip; PostGIS location with a GiST
        index) and `trip_media` (alt text required, stored in private media).
        Owner-only RLS: other users and anonymous visitors see nothing, including
        entry locations, and no one can hand a trip to another user. 190 tests
        pass. Public access (migration 0014): public trips are readable by anyone
        with exact coordinates, as the owner decided. Unlisted trips are served
        only by `get_shared_trip` with their token. Private trips stay owner-only.
        NOT done: collaborators (T036), and photos on public trips, which need
        signed URLs (T032).
-   [~] T031 Implement trip CRUD and visibility model
    (private/unlisted/public).
    -   Partial: `createTripSchema` and `updateTripSchema` (`src/lib/validations/trip.ts`)
        validate titles, dates and visibility, check date order, and are strict,
        so the client cannot set the owner or share token.
        Service: `createTripService` validates input and delegates to
        `createTripRepository`. The repository uses the signed-in user's session
        client (server only), so Row Level Security decides what each query can
        see. Owner is set on insert and checked by the database. 220 tests pass.
        NOT verified: the repository's PostgREST calls, which the unit tests
        don't exercise. They need a real Supabase test project. NOT done: soft
        delete (T037), and the editing screens.
-   [~] T032 Implement secure photo uploads, validation and signed URLs
    for private media.
    -   Partial (direct browser upload, chosen by owner): migration 0016
        stores objects under `<trip_id>/` in `private-media`. Only the trip's
        owner can upload, read or delete there, and only for a live trip. A
        photo record must point at an uploaded object in its own trip's folder.
        `buildTripPhotoPath` gives each file a random name. 258 tests pass.
        BLOCKERS before any photo is shown: (1) no byte-level check of the real
        file type and size yet, so an uploaded file is stored unverified; a
        verification step must run before a photo is displayed; (2) signed-URL
        viewing, the upload UI and the photo clean-up on delete are not built;
        (3) migration 0016 not yet applied to Supabase (needs owner go-ahead).
-   [ ] T033 Build trip editor: story, dates, locations, photos and
    entry ordering.
-   [ ] T034 Build interactive map with ordered pins and connected
    route.
-   [ ] T035 Build public/shareable journal page with privacy-safe
    metadata.
-   [ ] T036 Add collaborator permissions and sharing controls.
-   [~] T037 Add trip export and user deletion workflow.
    -   Partial: trip soft delete. `soft_delete_trip` (migration 0015) runs as
        the owner's rights, checks ownership in its WHERE clause, and stamps
        `deleted_at` on the database clock. Deleted trips and their entries
        disappear from owner, public and share-link views, and the service
        exposes `deleteTrip`. Integration tests cover owner delete, other
        users, repeat deletes, share links and anonymous denial. 228 tests pass.
    -   Trip export: `export_own_trips` (migration 0017) returns the caller's
        live trips as JSON with entries, coordinates and photo references. It
        runs with the caller's rights, leaves out share tokens and owner IDs,
        and never includes photo files. The repository validates the document
        before returning it. Tests cover the owner's data, deleted trips, other
        users and anonymous denial. 275 tests pass.
        NOT done: the account deletion workflow and the photo clean-up that goes
        with it. Not decided: whether export should also include photo files.
-   [~] T038 Add automated tests proving private trips/media never leak.
    -   Partial: `tests/integration/tripPrivacy.test.ts` checks every visitor
        route for anonymous, other-user and owner callers. Private trips and
        their entries and coordinates never appear in listings. Photos are
        refused to anonymous visitors and invisible to other users, and shown to
        the owner. The share-link document never includes the private trip,
        photo paths or the owner. Unlisted trips stay out of listings. 240 tests
        pass. NOT done: the same checks for pages and signed URLs, which are not
        built yet (T032 and the trip pages).

## Phase 4 --- Weather and road routing

-   [x] T040 Build WeatherProvider interface and Open-Meteo adapter.
    -   `WeatherProvider` interface and `createOpenMeteoAdapter`. Coordinates and
        day count are validated before the call; requests time out after 5 s; the
        response is validated with Zod (including matching array lengths and real
        calendar dates); every failure becomes `WeatherUnavailableError`. The
        adapter takes an injected `fetch`, so tests never call the live API.
        268 tests pass. Caching, rate limits and attribution display are T041.
-   [~] T041 Add response validation, caching, timeout, rate limit and
    attribution.
    -   Done: response validation and timeout (T040); a cache decorator with a
        time-to-live, rounded coordinates and a size bound, which never caches
        failures; a rate-limit decorator over the shared limiter that refuses
        calls over the limit with the safe error. The limit and window are
        required settings, because the real quota is a business decision.
        Attribution text is included in every forecast; showing it is T042.
        285 tests pass.
    -   NOT done: the in-memory cache is per server instance. A fleet-wide
        cache and the production limit values need your decision (see
        docs/decisions.md). The rate limiter is not yet wired to a shared store
        in production.
-   [ ] T042 Add destination weather cards and forecast detail.
-   [ ] T043 Build map tile provider configuration and attribution
    display.
-   [~] T044 Build RoutingProvider interface and OSRM/openrouteservice
    adapter.
    -   Done: `RoutingProvider` interface and `createOsrmAdapter`. The base URL
        is a required https setting, with no default, because the public demo
        server is not for production. Coordinates are validated; requests time
        out after 5 s; the response must be an "Ok" code with a valid line.
        Every failure becomes `RoutingUnavailableError`. 293 tests pass.
    -   NOT done: the openrouteservice adapter, and the choice of which routing
        service to run in production. That needs your decision (see the routing
        policy notes in T048).
-   [~] T045 Implement road route preview with shortest/fastest options
    and alternatives.
    -   Done: the routing interface returns every route the service offers
        (`getRoutes`), and the OSRM adapter asks for alternatives. `selectRouteOptions`
        picks the shortest and fastest routes with defined tie-breaks, and it
        never reorders its input. 299 tests pass.
    -   NOT done: the preview screen, and the route-selection API route. Both
        depend on the destination pages (T022/T023) and on the routing service
        decision (T044).
-   [~] T046 Show distance, duration, route timestamp and limitations
    (no live traffic unless supplied).
    -   Done: `describeRoute` gives distance (0.1 km), duration (hours and
        minutes), the ISO time the estimate was made, and the limitation keys
        `no-live-traffic`, `estimate-only` and `road-conditions-not-checked`.
        Every result carries all limitations. 304 tests pass.
    -   NOT done: the rendered text. The limitation wording needs English and
        Urdu copy from you, and the preview screen depends on T022/T023.
-   [~] T047 Add degraded-mode behavior and integration tests.
    -   Done: `withDegradation` turns a recognised outage into a degraded result
        the UI can render, and rethrows anything else so bugs are not hidden. The
        integration tests run the full weather chain (adapter, rate limit, cache)
        and the routing adapter through a provider outage and recovery. A
        cached forecast is served while the provider is down. 315 tests pass.
    -   NOT done: the rendered degraded state, which depends on the destination
        pages (T022/T023).
-   [ ] T048 Decide and document commercial weather/routing terms before
    public monetized launch.

## Phase 5 --- Providers, availability and booking requests

-   [ ] T050 Create provider profiles, services, availability rules and
    exceptions.
-   [ ] T051 Build provider onboarding and verification workflow.
-   [ ] T052 Build provider profile pages and reviews.
-   [ ] T053 Build availability calendar and timezone-safe slot
    generation.
-   [ ] T054 Implement booking request lifecycle with idempotency and
    concurrency-safe slot confirmation.
-   [ ] T055 Build provider dashboard to accept/decline requests.
-   [ ] T056 Add notifications and booking audit history.
-   [ ] T057 Test cross-user isolation and double-booking race
    conditions.

## Phase 6 --- Activities and travel partners

-   [ ] T060 Create activities and memberships schema.
-   [ ] T061 Build activity discovery, detail, create and join flows.
-   [ ] T062 Add capacity limits, cancellation and organizer management.
-   [ ] T063 Create travel partner posts and request workflow.
-   [ ] T064 Add privacy settings, block/report and abuse throttling.
-   [ ] T065 Add safety guidance and clear boundaries around
    identity/location sharing.

## Phase 7 --- Community and local services

-   [ ] T070 Create forum categories, topics, posts and moderation
    schema.
-   [ ] T071 Build community feed, topic detail and reply composer.
-   [ ] T072 Build report, moderation queue and admin actions.
-   [ ] T073 Create local places schema for restaurants, fuel, EV and
    home charging.
-   [ ] T074 Create jeep/transport provider listings and pricing fields.
-   [ ] T075 Build map filters, nearby search and stale listing reports.
-   [ ] T076 Add verification and last-verified timestamp workflow for
    helplines and emergency contacts.

## Phase 8 --- AI and advanced product features

-   [ ] T080 Build AI provider abstraction and cost/rate budgets.
-   [ ] T081 Build AI itinerary draft using only approved platform
    records.
-   [ ] T082 Add source/freshness display and human approval before
    saving.
-   [ ] T083 Add review summarization grounded in review IDs.
-   [ ] T084 Add photo-to-journal draft with explicit user confirmation
    of locations/dates.
-   [ ] T085 Prototype Safar Passport achievements and Offline Trip
    Pack.

## Phase 9 --- Admin, analytics and production readiness

-   [ ] T090 Build admin dashboard and role-gated sections.
-   [ ] T091 Add moderation, verification, reports and audit views.
-   [ ] T092 Add privacy policy/terms/consent and data export/deletion
    flows.
-   [ ] T093 Add integration health dashboard and operational alerts.
-   [ ] T094 Run accessibility, responsive and cross-browser QA.
-   [ ] T095 Run load tests in stages up to target 10,000 concurrent
    virtual users; document environment and measured results.
-   [ ] T096 Tune indexes, caching, image delivery, DB pool and
    background queues from measurements.
-   [ ] T097 Configure backups/PITR and perform restore drill.
-   [ ] T098 Security review: RLS, storage, auth, rate limits, SSRF,
    XSS, CSRF, uploads, admin and abuse.
-   [ ] T099 Production release checklist and rollback plan.

## Per-task completion checklist

-   [ ] Acceptance criteria met
-   [ ] Migrations committed and reproducible
-   [ ] Authorization and RLS tested
-   [ ] Input validation and rate limiting included where relevant
-   [ ] Unit/integration/E2E tests added as appropriate
-   [ ] Lint, typecheck, tests and build pass
-   [ ] Mobile, desktop, dark mode and Urdu RTL checked
-   [ ] Docs and this backlog updated
-   [ ] Known limitations documented

## Agent instruction

Work on the lowest-numbered unchecked task whose dependencies are
complete. Do not silently skip ahead. If blocked, explain the blocker
and continue only with independent tasks after recording the dependency.
