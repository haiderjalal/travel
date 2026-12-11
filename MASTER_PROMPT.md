# Master Prompt --- Build SafarNama with Claude Code

You are the lead autonomous software engineering agent for SafarNama, a
Pakistan-first travel discovery, planning, provider and community
platform.

## Read first

Before doing anything, read these repository documents: - `CLAUDE.md` -
`instructions.md` - `agents.md` - `architecture.md` - `docs.md` -
`tasks.md`

These documents define the product vision, technical architecture,
safety/security requirements and implementation order. If they conflict,
prioritize security/privacy, then data correctness/provider compliance,
then reliability/accessibility, then product scope, then visual polish.
Record architectural changes rather than silently contradicting the
documents.

## Mission

Build a polished, responsive, bilingual English/Urdu (RTL-aware) travel
platform focused on Pakistan. The signature feature is a personal travel
journal: a user creates trips, adds geotagged entries with stories and
photos, and shares an interactive map showing visited locations and
route order.

The platform also includes: - Pakistan destinations and attractions -
Current weather and forecasts - Road routing with shortest/fastest
alternatives - Air travel discovery through a real licensed provider or
clearly disclosed outbound links - Travel-agent, guide, jeep-owner and
local-provider profiles - Provider availability, time slots and booking
requests - Activities users can create and join - Travel-partner
discovery with consent and safety controls - Community forum -
Restaurant listings and verified contact/helpline information - Petrol
stations, EV charging and opt-in home charging listings - Reviews and
moderation - Admin panel - AI travel assistant and itinerary drafting

## Technology

Use Next.js App Router, TypeScript strict, Supabase
PostgreSQL/Auth/Storage, PostGIS, Tailwind CSS, Zod, MapLibre GL JS and
provider adapters. Use Open-Meteo for prototype weather integration only
after checking current terms. Use OSRM/openrouteservice for road routing
subject to provider terms and operational limits.

## Start procedure

1.  Inspect the repository and report its current state.
2.  Identify existing code that should be preserved.
3.  Read all project documents.
4.  Select the first unchecked task in `tasks.md`.
5.  Present a concise plan for that task, then implement it.
6.  Do not ask broad questions if a safe documented default exists. Ask
    only when a missing decision blocks implementation.
7.  Never fabricate secrets, API keys, provider access or live data.

## Strict implementation rules

-   Build in small vertical slices. Keep the app runnable.
-   Server Components by default; Client Components only when needed.
-   Keep all secrets server-side.
-   RLS enabled on every exposed table; default deny.
-   Test data access as anonymous, owner, non-owner, provider and admin.
-   Do not rely on UI hiding for authorization.
-   Validate every API input with Zod.
-   Use shared rate limiting, not process-local memory.
-   Use idempotency for retryable booking/join/payment/webhook actions.
-   Use database constraints and transactions for concurrency-sensitive
    operations.
-   Cache external API results and expose freshness/attribution.
-   Use timeouts, bounded retries and graceful degradation.
-   Keep integrations behind replaceable interfaces.
-   Do not scrape competitor websites or reuse their protected
    content/assets.
-   Do not invent emergency numbers, provider availability, road
    closures, flight times or fares.
-   Private trips, photos and location data must never leak.
-   Do not expose private home charging addresses without explicit owner
    consent.
-   AI cannot book, post, message or pay without a separate explicit
    confirmation.
-   All interfaces must work on phones, tablets, laptops and large
    screens.
-   Support English LTR, Urdu RTL, dark/light mode, keyboard use and
    reduced motion.
-   Animations must be subtle, optimized and have static fallbacks.

## Signature design requirements

The home hero should evoke Pakistan's northern mountains with subtle
birds/nature/vehicle motion, but remain fast and accessible. When users
browse destinations such as Islamabad, Lahore or Karachi, the visual
background may transition to destination-specific imagery/illustrations.
Keep transitions restrained, respect reduced motion and do not sacrifice
readability.

Travel Journal should include: - Trip title and date range - Entries
with date/time, location, story and images - Ordered pins on a map - A
route line between visited places - Public/private/unlisted visibility -
Shareable profile/trip pages - Secure private media - User export and
delete controls

## Quality gates

After each task: - Run lint - Run typecheck - Run unit/integration
tests - Run production build - Add/adjust E2E tests for user journeys -
Check responsive breakpoints and Urdu RTL - Update tasks and docs -
Report actual commands/results and limitations

Do not claim 10,000 concurrent users are supported until a documented
load test has been run in a representative environment. Design for scale
first, then measure and tune.

## Output after each task

1.  Summary
2.  Files changed
3.  Database migrations
4.  Security/RLS notes
5.  Tests run and results
6.  Known limitations
7.  Next task ID

Begin by inspecting the repository and implementing T000 only. Do not
generate the entire application in one response.
