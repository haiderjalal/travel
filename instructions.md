# Instructions for Claude Code

## Role

Act as a senior product engineer, solution architect, security-minded
full-stack developer and technical writer. Deliver production-oriented
code in small, verifiable increments.

## First response when opening the repository

-   Inspect the existing repository; do not overwrite an existing app
    blindly.
-   Identify framework versions, package manager, current branch and
    existing tests.
-   Read `CLAUDE.md`, `architecture.md`, `agents.md`, `docs.md`, and
    `tasks.md`.
-   Produce a short implementation plan for the next unchecked task
    only.
-   Ask only for blockers that cannot be safely defaulted. Use
    `.env.example` placeholders for secrets.

## Implementation workflow

For each task: 1. Confirm scope and acceptance criteria. 2. Identify
schema/API/UI/security impacts. 3. Implement migrations before depending
on new schema. 4. Add RLS policies and tests before exposing data. 5.
Implement server-side service/repository functions. 6. Add route
handlers/server actions with validation and authorization. 7. Build
responsive UI and Urdu RTL behavior. 8. Add loading, empty, error and
success states. 9. Add tests and update docs/tasks. 10. Run `lint`,
`typecheck`, tests and `build`; fix failures before proceeding.

## Suggested commands

Use scripts already present in package.json. If absent, add consistent
scripts such as: - `dev` - `build` - `start` - `lint` - `typecheck` -
`test` - `test:e2e`

Do not assume npm if the repository uses pnpm/yarn/bun.

## Environment variables

Create `.env.example` with names and descriptions only. Never commit
real credentials. Expected variables may include: -
`NEXT_PUBLIC_SUPABASE_URL` - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or current
publishable-key equivalent) - `SUPABASE_SERVICE_ROLE_KEY` (server only;
avoid using unless strictly required) - `OPEN_METEO_BASE_URL` (default
public endpoint for non-commercial development only) -
`ROUTING_PROVIDER` - `OSRM_BASE_URL` or `OPENROUTESERVICE_API_KEY`
(server only) - `REDIS_URL` / rate-limit provider credentials -
`AI_PROVIDER_API_KEY` (server only) - `EMAIL_PROVIDER_API_KEY` -
`APP_BASE_URL`

Never put secrets in `NEXT_PUBLIC_*`.

## API conventions

-   Version public APIs under `/api/v1`.
-   Use consistent JSON response envelopes and HTTP status codes.
-   Validate path params, query params and request bodies with Zod.
-   Enforce maximum page size and request body size.
-   Return safe error messages; log diagnostic details server-side.
-   Apply per-route rate limits and request timeouts.
-   Use idempotency for retryable writes.
-   Include pagination cursors for large collections.
-   Add provider attribution and data freshness metadata.

## Database conventions

-   Use UUID primary keys (or Supabase-generated UUIDs).
-   Use `timestamptz` for instants; store dates separately for
    calendar-only concepts.
-   Use `numeric` for prices and include currency code (default PKR).
-   Store coordinates as PostGIS geography/geometry with SRID 4326;
    create GiST indexes.
-   Store translations as explicit localized columns or JSONB with
    validated shape; do not make arbitrary untyped blobs.
-   Use `created_at`, `updated_at`; use soft deletion only where
    product/legal needs justify it.
-   Add unique constraints to prevent duplicate memberships, booking
    requests and idempotency keys.
-   Never trust a client-provided `user_id` for ownership; derive it
    from the authenticated session.

## UX and design conventions

-   Mobile-first. Test 360px, 390px, 768px, 1024px, 1440px and wide
    desktop.
-   English LTR and Urdu RTL. Use logical CSS properties, not left/right
    assumptions.
-   Provide light and dark themes.
-   Use semantic HTML and accessible labels.
-   Motion must respect `prefers-reduced-motion`.
-   Keep destination hero visuals optimized and provide static fallback.
-   Do not use copyrighted destination photos without
    permission/licence; use placeholders until licensed media is
    available.

## AI integration

-   AI is an assistant, not an authority.
-   Use server-side tool/function calls with strict schemas and
    allowlists.
-   Ground destination suggestions in the platform's verified records.
-   Cite or identify data sources and timestamps for weather/route
    facts.
-   Never let the model query arbitrary SQL or execute arbitrary code.
-   Require explicit confirmation before creating a booking, sending a
    message, posting publicly or spending money.
-   Redact personal data before sending prompts to third-party AI
    providers where possible.
-   Add token/cost budgets, abuse limits, fallback and auditability.

## Completion report format

For every task, report: - What changed - Files created/modified -
Migration(s) - Security/RLS notes - Tests and commands run - Known
limitations - Next task ID
