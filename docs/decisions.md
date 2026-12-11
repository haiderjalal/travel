# Architecture Decision Records

Status values: **Accepted** (approved by the owner), **Proposed** (drafted,
awaiting owner approval; do not treat as final), **Superseded**.

---

## ADR-0001: Brand direction "Northern Escape"

- **Status:** Accepted (2026-12-11, owner decision for T001)
- **Context:** `architecture.md` section 9 defines two concepts and requires
  one to be chosen before theme tokens are finalized (T006).
- **Decision:** Use Northern Escape: Pine `#123B35`, Glacier `#4FA99A`,
  Mist `#EAF2EF`, Sand `#DCC9A5`, Ink `#172321`, Amber `#E5A84B`.
- **Consequences:** Theme tokens (T006) are built from this palette. Light
  and dark values and WCAG AA contrast checks are still required.
- **Open:** "SafarNama" is a working name. Trademark and domain availability
  must be confirmed before public launch (see `CLAUDE.md` header).

## ADR-0002: Package manager is npm

- **Status:** Accepted (2026-12-11, owner approval for T003)
- **Decision:** Use npm with `package-lock.json` committed.
- **Consequences:** Scripts run as `npm run <script>`. pnpm and yarn are not used.

## ADR-0003: Application stack baseline

- **Status:** Accepted (2026-12-11, owner approval for T003)
- **Decision:** Next.js 16.5.1 (App Router), React 19.3.1, TypeScript strict,
  Tailwind CSS 4.3.3 (via `@tailwindcss/postcss`), ESLint 10 with
  `eslint-config-next`, Zod 4 for validation, Vitest 4 for unit tests.
- **Consequences:** Playwright (E2E) and Supabase are added by T008/T010 and
  the E2E task, not here.
- **Known issue:** `npm install` prints `ERESOLVE overriding peer dependency`
  warnings from `eslint-config-next`. Lint, typecheck and build pass. Recheck
  when `eslint-config-next` publishes support for the installed ESLint major.

## ADR-0004: Hosting

- **Status:** Proposed
- **Options:**
  1. **Vercel** (recommended for prototype): first-class Next.js support,
     preview deployments. Document function timeout and cold-start limits.
  2. Self-hosted Node container: more control over egress and caching,
     more operational work.
- **Decision needed:** Owner to choose before the first deployment (T099).

## ADR-0005: Map tiles

- **Status:** Proposed
- **Recommendation:** MapLibre GL JS with a tile provider that has an explicit
  production licence and SLA (or self-hosted tiles).
- **Rule:** Public OpenStreetMap community tile servers are **not** used as a
  production tile source.
- **Decision needed:** Choose the commercial tile provider or self-hosting
  before T043.

## ADR-0006: Road routing

- **Status:** Proposed
- **Recommendation:** Self-hosted OSRM as the primary adapter, with
  openrouteservice as an alternative behind the same `RoutingProvider`
  interface. Check plan limits and attribution for each.
- **Decision needed:** Before T044.

## ADR-0007: Flight data

- **Status:** Proposed
- **Recommendation:** No fabricated schedules or fares. Show clearly labelled
  outbound search links until a licensed flight-data provider is contracted.
- **Decision needed:** Before any air-mode feature.

## ADR-0008: Rate limiting

- **Status:** Proposed
- **Recommendation:** A shared store (Redis-compatible, e.g. Upstash) behind a
  `RateLimiter` interface. In-memory counters are not used because serverless
  instances do not share memory.
- **Decision needed:** Before T015.
- **Owner decision:** Keep the Postgres-backed shared store (migration 0011,
  `increment_rate_limit_counter`). No new vendor is added. Upstash/Redis is not
  adopted; it remains an option behind the `RateLimitStore` interface if traffic
  outgrows the database. Expired counter rows still need a scheduled cleanup job.

## ADR-0009: Email

- **Status:** Proposed
- **Recommendation:** A contracted transactional email provider behind an
  `EmailService` interface. Confirm Pakistan deliverability, sender
  verification, cost and data-handling terms.
- **Decision needed:** Before T056.

## ADR-0010: Weather data

- **Status:** Proposed
- **Recommendation:** Open-Meteo through a `WeatherProvider` adapter, with
  caching by rounded coordinate and attribution. The free hosted tier is
  non-commercial, so a commercial plan or self-hosting is required before a
  monetized launch.
- **Decision needed:** Before T048.
- **Open for owner decision (T041):**
  - Shared cache: the current cache is per server instance. Choose a shared
    store (for example a Postgres table) before relying on it at scale.
  - Quota: the rate-limit window and maximum calls are required settings and
    have no default. Set them from the provider's terms once the plan is chosen.

## ADR-0011: Supabase authentication and identity tests

- **Status:** Proposed
- **Recommendation:** Use `@supabase/ssr` with `getUser()` (not `getSession()`)
  for server-side session checks, and the publishable key only in browser code.
  Profiles are created by a `security definer` trigger on `auth.users`; clients
  get no insert or delete rights and may update only safe columns. Roles stay in
  a separate table (T012). RLS policies are tested against an in-process
  PostgreSQL with PostGIS (`@electric-sql/pglite`), which runs the real migrations
  without a network connection. Real Supabase behaviour should still be confirmed
  once the project is applied.
- **Decision needed:** Before the migration is applied to a Supabase project.

## ADR-0012: Server database access uses the service-role key

- **Status:** Accepted (chosen by the owner)
- **Decision:** Trusted server code connects to Supabase with the service-role
  key, read through `getServiceRoleEnv()` and used only from
  `src/lib/supabase/adminClient.ts`. The key is never prefixed `NEXT_PUBLIC_`.
- **Consequences:**
  - The service role bypasses row-level security, so every server query must
    enforce its own access rules. Keep the policies in the migrations anyway,
    since they still protect any client that uses the publishable key.
  - The key works through Supabase's REST API, not raw SQL. Repositories that
    use raw SQL (the idempotency store and the destination listing) must be
    rewritten for the REST client. Done: the idempotency claim and the
    destination listing now run as Postgres functions (migrations 0007 and 0008)
    called over RPC through `src/lib/supabase/rpc.ts`. Those functions are
    executable only by the service role.
  - Tests run the SQL against in-process PostgreSQL, so they do not cover the
    REST layer. A contract test against a real Supabase project is still needed.

## ADR-0013: Admin role is granted by the owner through SQL only

- **Status:** Accepted (chosen by the owner)
- **Decision:** No application route, admin screen or server function grants or
  revokes the `admin` role. The owner grants it by running a reviewed SQL
  statement against the database, for example
  `update public.user_roles set role = 'admin' where user_id = '<uuid>';`.
  The statement is run in the Supabase SQL editor or through a migration, never
  from application code.
- **Consequences:**
  - The first admin is created the same way as every later one. No bootstrap
    endpoint exists that could be abused.
  - Admins cannot promote other users from the app. Adding delegated admin
    management later needs a new ADR.
  - Changes to the role are auditable through the database, and they should be
    recorded in `admin_audit_logs` by the owner where practical.
