# SafarNama

Pakistan-first travel discovery, planning, provider and journal platform.
English and Urdu (RTL) are supported.

> Working name only. Confirm trademark and domain availability before public launch.

## Status

Phase 0 (foundation) in progress. See [`tasks.md`](tasks.md) for the backlog.
Completed so far: T000 (inspection), T001 (brand direction), T002 (decision
records), T003 (app scaffold), T004 (environment contract).

## Stack

Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4,
Zod, Vitest. Supabase, MapLibre, routing and weather adapters are added by
later tasks. See [`docs/decisions.md`](docs/decisions.md).

## Getting started

Requirements: Node.js 20.9 or newer, npm.

```powershell
npm install
Copy-Item .env.example .env.local   # then fill in APP_BASE_URL
npm run dev
```

Open http://localhost:3000.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript without emit |
| `npm run test` | Unit tests (Vitest) |

## Configuration

Environment variables are documented in [`.env.example`](.env.example).
Never commit `.env.local` or any real credentials. Server-only secrets must
never use the `NEXT_PUBLIC_` prefix. Validation lives in
[`src/lib/env/serverEnv.ts`](src/lib/env/serverEnv.ts).

## Documentation

- [`Claude.md`](Claude.md): project constitution
- [`architecture.md`](architecture.md): system architecture
- [`instructions.md`](instructions.md): engineering workflow
- [`tasks.md`](tasks.md): ordered backlog
- [`docs/decisions.md`](docs/decisions.md): architecture decision records
