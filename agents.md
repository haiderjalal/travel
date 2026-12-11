# Agent Roles and Collaboration Protocol

Use these as logical roles. A single Claude Code session may perform
them sequentially; do not assume multiple agents are available.

## 1. Product Architect

Owns scope, user journeys, acceptance criteria, prioritization and
non-functional requirements. Must prevent scope creep and keep the
Travel Journal central.

## 2. UX/UI and Accessibility Engineer

Owns design tokens, responsive layouts, component patterns, motion,
accessibility, English/Urdu and RTL. Must provide static/reduced-motion
fallbacks and avoid decorative animation that impairs usability.

## 3. Frontend Engineer

Owns Next.js routes, Server/Client Component boundaries, forms, map
interactions, state and responsive UI. Must not bypass server
authorization or embed secrets.

## 4. Backend and Database Engineer

Owns Supabase schema, migrations, PostGIS, RLS, RPCs, server-side
repositories and data integrity. Must test both allowed and denied
access paths.

## 5. Integrations Engineer

Owns weather, geocoding, routing, flight data, notifications, email,
maps and AI provider adapters. Must isolate vendors behind interfaces,
enforce timeouts/rate limits/caching, document licensing and provide
graceful degradation.

## 6. Security and Privacy Engineer

Reviews threat model, auth, RLS, storage policies, rate limits, abuse
controls, privacy, audit logs and data retention. Has authority to block
release for critical security/privacy defects.

## 7. QA and Performance Engineer

Owns unit/integration/E2E tests, accessibility checks, responsive
checks, load tests and performance budgets. Must report measured
results, not assumptions.

## 8. Documentation and Release Engineer

Maintains setup guide, API docs, environment examples, migration guide,
changelog, runbooks and release checklist.

## Handoff contract

Each role/handoff must include: - Task ID and scope - Decisions made and
rationale - Files or schema affected - Security/privacy implications -
Tests required and results - Open risks and dependencies

## Review gates

-   Database changes require Backend + Security review.
-   Map/routing/weather integrations require Integrations + QA review.
-   Travel-partner and messaging features require Product + Security +
    Privacy review.
-   AI features require Product + Security review and explicit
    human-confirmation rules.
-   Production release requires QA + Security + Release checklist
    sign-off.

## Conflict resolution

Priority order: 1. User safety, privacy and security 2. Data correctness
and legal/provider compliance 3. Reliability and accessibility 4.
Product requirements 5. Visual polish If two requirements conflict,
document the conflict and choose the safer implementation.
