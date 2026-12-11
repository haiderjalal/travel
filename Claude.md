# SafarNama --- Claude Code Project Constitution

> Product: Pakistan-first travel discovery, planning, community and
> travel-journal platform. Working brand name only. Confirm
> trademark/domain availability before public launch.

## 1. Mission and product principles

Build a responsive, bilingual (English/Urdu) platform that helps people
discover Pakistan, plan safer journeys, connect with local providers and
fellow travellers, and preserve/share trip memories on an interactive
map.

The personal Travel Journal is a signature feature and must be treated
as a first-class product area: - Users create trips and trip entries. -
Each entry can contain a location, date/time, story, photos and optional
activity. - Entries appear as ordered pins and a connected route on a
map/globe-style view. - A public/private/unlisted visibility setting
controls who can see a trip. - A shareable trip page presents photos,
stories, map and route timeline.

Build in vertical slices. Do not attempt every feature in one giant
change. Keep the app runnable after every task.

## 2. Non-negotiable stack

-   Next.js App Router, React, TypeScript (strict).
-   Supabase: PostgreSQL, Auth, Storage, Realtime only where justified.
-   PostGIS for geo queries and spatial indexes.
-   Tailwind CSS and accessible reusable UI components.
-   Zod for server input validation.
-   MapLibre GL JS with a compliant tile provider; do not assume public
    OSM tile servers are an unrestricted production CDN.
-   Open-Meteo adapter for weather; verify commercial licence and quota
    before production.
-   OSRM / openrouteservice adapter for road routing; check service
    policies, attribution, rate limits and self-hosting needs.
-   Tests: unit/integration tests plus Playwright end-to-end tests.
-   Deploy target may be Vercel or another Next.js host; document
    platform-specific limits.

## 3. Engineering rules

1.  TypeScript strict; avoid `any`. Explain unavoidable exceptions.
2.  Server Components by default. Add Client Components only for browser
    interaction (maps, forms, animation, stateful controls).
3.  Keep secrets server-only. Never expose Supabase service-role keys,
    AI keys, provider keys or private tokens to the browser.
4.  Use the Supabase publishable/anon key only with correctly designed
    RLS policies.
5.  Every user-owned table must have RLS enabled and tested. Deny by
    default.
6.  Authorize on the server for every mutation. UI hiding is not
    authorization.
7.  Validate all external input with Zod; normalize and bound
    pagination, sorting, search and upload metadata.
8.  Use idempotency keys for booking/payment/creation operations that
    may be retried. Persist key + request hash + result; reject reuse
    with a different payload.
9.  Rate-limit by authenticated user and IP where appropriate. Use a
    shared store (e.g. Redis/Upstash or edge gateway), not in-memory
    counters in serverless instances.
10. Use timeouts, retries with jitter, circuit breakers and cache for
    third-party APIs. Do not retry non-idempotent writes blindly.
11. Use database transactions for multi-row invariants. Use unique
    constraints for concurrency safety.
12. Keep migrations versioned and reproducible. Never make undocumented
    manual production schema edits.
13. Use signed, time-limited URLs for private media. Validate MIME type,
    size and image dimensions; consider malware scanning for documents.
14. Escape/render user-generated content safely. Prevent XSS, CSRF,
    SSRF, SQL injection and open redirects.
15. Add structured logs, request IDs, error monitoring and audit events.
    Never log passwords, tokens, private message bodies or sensitive
    personal data.
16. Respect data-provider licences, attribution and terms. Do not scrape
    competitor websites or copy proprietary content/assets.
17. Design for keyboard navigation, screen readers, reduced motion,
    sufficient contrast and mobile touch targets.
18. Support Urdu RTL throughout layout, typography, navigation, forms,
    map controls and mixed-language text.
19. Add loading, empty, error, offline/degraded and permission-denied
    states.
20. Keep components small, domain-oriented and documented. Comments
    explain why, not obvious syntax.

## 4. Product boundaries and trust

-   Provider listings are user/provider submitted until verified. Show
    verification state clearly.
-   Availability is not confirmed until the provider or booking system
    confirms it.
-   Reviews must be tied to a real completed/verified interaction where
    feasible; flag unverified reviews.
-   Emergency/helpline numbers must be sourced, dated and marked with a
    last-verified timestamp. Never invent emergency contacts.
-   Weather and route information are advisory, may be stale and must
    not be presented as guaranteed safe.
-   Road closures, landslides, weather warnings and remote-area
    connectivity need explicit caveats.
-   Do not expose precise home locations, private itineraries or live
    user location without explicit consent.
-   Travel-partner matching must be opt-in, privacy-aware and include
    block/report controls.
-   Do not launch payments or escrow without legal, financial, refund
    and fraud review.

## 5. Performance and scale

Target: 10,000 concurrent active users as a design and test objective,
not a guarantee. - Establish baseline budgets: LCP \<= 2.5s p75, INP \<=
200ms p75, CLS \<= 0.1 p75 on representative devices/networks. -
Paginate lists; never fetch entire datasets. - Use Postgres indexes and
PostGIS GiST indexes for spatial lookups. - Cache public destination
content, weather snapshots and static assets. - Use CDN image
transformations, responsive image sizes and lazy loading. - Move email,
image processing, notifications, AI jobs and imports to background
workers. - Load maps and heavy animation only when needed; respect
reduced-motion preference. - Load test critical journeys with k6 or
equivalent at staged concurrency; measure DB pool, p95 latency, error
rate and provider quotas.

## 6. Working protocol for the coding agent

Before coding: 1. Inspect repository, package manager, existing
conventions and current task. 2. Read `architecture.md`, `agents.md`,
`docs.md` and `tasks.md`. 3. State assumptions and identify missing
secrets/configuration without inventing values. 4. Implement only the
current task and its dependencies. 5. Add/update tests, docs, migrations
and `.env.example`. 6. Run lint, typecheck, tests and build. Report
exact commands and outcomes. 7. Update `tasks.md` checkboxes and note
blockers. 8. Do not mark work complete if tests were skipped or failed.

## 7. Definition of done

A task is done only when: - Acceptance criteria pass. - Authorization
and RLS are implemented and tested where data access is involved. -
Input validation, error states and rate limits are present where
applicable. - Responsive and Urdu RTL behavior is checked. - Tests pass;
lint/typecheck/build pass. - Documentation and migrations are updated. -
No secrets, mock-only claims or unlicensed assets are committed.

## 8. Things not to do

-   Do not build all modules in one commit.
-   Do not put service-role keys in client code.
-   Do not use public OSM tile servers as a production tile service
    without checking policy.
-   Do not claim real-time availability if it is manually entered or
    stale.
-   Do not claim flight schedules, prices, road status or emergency
    numbers are live unless connected to a reliable provider and
    timestamped.
-   Do not scrape Google Maps, Tripadvisor, Bookme or other competitors.
-   Do not copy competitor UI, text, photos or branding.
-   Do not build AI features that silently publish, message, book or
    spend money.
-   Do not use AI output as verified safety, medical, legal or emergency
    advice.
-   Do not use animation that blocks content, harms accessibility or
    causes mobile performance problems.
