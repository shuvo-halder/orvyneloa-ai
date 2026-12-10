# Orvyneloa

**All your AI models. One workspace.**

Orvyneloa is a self-hosted, single-user, multi-model AI chat application. It provides a clean ChatGPT-style workspace backed by your own PostgreSQL database while using authorized external cloud AI APIs for inference.

- Repository: [github.com/shuvo-halder/orvyneloa-ai](https://github.com/shuvo-halder/orvyneloa-ai)
- Homepage: [orvyneloa.omeluvo.online](https://orvyneloa.omeluvo.online)
- Version: `0.1.0-alpha`

> **Current status:** Phases 01–03 are merged on `master`: Next.js 16.5.1 foundation, authentication/guards/rate-limiting and conversation/message persistence APIs (Phase 02), and the chat workspace UI with a localStorage mock path (Phase 03) — build, lint, typecheck, 55 unit tests and 3 E2E tests pass. Development is proceeding **code-first** (ADR-021): live PostgreSQL/Docker verification is blocked because Docker/PostgreSQL are not installed on the current low-end development PC (see `docs/PROGRESS.md`, `docs/KNOWN_ISSUES.md`). External AI providers are not yet integrated (Phase 04 next).

Orvyneloa does **not** run local language models. When an external provider is enabled, the selected conversation context is transmitted to that provider. Orvyneloa is not an offline or fully private system.

## Why Orvyneloa

- One private workspace for multiple AI providers and models.
- Persistent conversations stored in your own PostgreSQL database.
- Manual model selection and policy-constrained automatic selection.
- Free-only budget protection with fail-closed eligibility checks.
- Streaming responses, cancellation, regeneration, editing, branching, search, and export.
- Lightweight deployment on a small Linux VPS without local inference.

## Technology Stack

- TypeScript (strict), Next.js 16 App Router, React 19
- Tailwind CSS 4 and shadcn/ui
- Vercel AI SDK (planned integration, Phase 04)
- PostgreSQL and Drizzle ORM
- Better Auth
- Zod
- React Markdown and Shiki
- pnpm 12 (pinned via `packageManager` + lockfile)
- Vitest and Playwright
- Docker Compose and Nginx (target deployment, Phase 07)

## Repository Structure

```text
src/app/                    Next.js routes and pages
src/components/             UI (chat, sidebar, settings, ui primitives)
src/lib/ai/                 Provider gateway (Phase 04)
src/lib/auth/               Better Auth integration and guards
src/lib/db/                 Drizzle schema, client, repositories
src/lib/security/           Rate limiting, origin checks, redaction
src/lib/validation/         Zod schemas (env, conversations, messages)
src/types/                  Shared application types
drizzle/                    SQL migrations and metadata
tests/unit/                 Vitest unit tests
tests/integration/          Database integration tests (require a DB)
tests/e2e/                  Playwright tests
scripts/                    Provisioning, backup, restore scripts
nginx/                      Reverse proxy configuration (Phase 07)
docs/                       Authoritative project documentation
```

## Prerequisites

- Node.js >= 20.9 (Node 24 LTS recommended) with Corepack
- pnpm 12.28.0 via Corepack (`packageManager` field pins it)
- PostgreSQL 16+ for local non-Docker database work
- Docker Engine and Docker Compose for containerized development/deployment
- A Linux VPS with 2–4 GB RAM for the production target (to be verified in Phase 07)

> Current development environment gaps: Docker/Compose and `psql` are not installed on the low-end dev PC, so live migration and compose validation are pending (see `docs/KNOWN_ISSUES.md`).

## Quick Start (Development)

```bash
corepack enable
pnpm install
cp .env.example .env   # then replace every placeholder with a real local value
pnpm dev               # http://localhost:3000
```

Available scripts:

```bash
pnpm dev            # development server
pnpm build          # production build
pnpm start          # production server
pnpm lint           # ESLint
pnpm typecheck      # tsc --noEmit (TypeScript 7 via @typescript/native)
pnpm test           # Vitest unit tests
pnpm test:integration  # DB integration tests (skips without a database)
pnpm test:e2e       # Playwright E2E (install browsers first: pnpm test:e2e:install)
pnpm admin:provision   # provision the single administrator (requires DATABASE_URL + ADMIN_* env)
pnpm db:generate    # generate a Drizzle migration
pnpm db:migrate     # apply migrations (requires DATABASE_URL)
pnpm db:check       # validate migration journal
docker compose config
```

## Environment Configuration

1. Copy `.env.example` to `.env`.
2. Replace every placeholder with a locally generated secret or correct value.
3. Never commit `.env`.
4. Provider credentials stay server-side only (never `NEXT_PUBLIC_`).
5. Generate a strong `BETTER_AUTH_SECRET`; do not reuse example values.
6. Keep `FREE_ONLY_DEFAULT=true` and external providers disabled until verified.

Server environment is validated with Zod (`src/lib/validation/env.ts` on the Phase 02+ branches); production refuses placeholder secrets, weak auth secrets, insecure cookies, and incomplete provider configuration. See `.env.example` for the full variable list and `docs/DEPLOYMENT.md` for guidance.

## Branches

| Branch | Contents |
|---|---|
| `master` | Phases 00–03 merged (foundation, auth/persistence APIs, chat workspace UI) |
| `feat/phase-02-auth-persistence` | Merged via PR #1 — kept as history |
| `feat/phase-03-chat-workspace` | Merged via PR #2 — kept as history |

Development continues on a new feature branch per phase, committed per task and merged by the owner. Next is Phase 04 (AI gateway) on `feat/phase-04-ai-gateway`.

## Free-Only Policy

Orvyneloa defaults to free-only mode:

- Unknown pricing means ineligible.
- Models require verified zero-cost pricing metadata with a source and date.
- Pricing verification becomes stale after 30 days by default.
- Automatic routing never selects paid or unknown-cost models.
- Provider-side quotas and billing remain authoritative.
- Application-side filtering cannot guarantee zero charges if a provider changes its terms or billing behavior.

See `docs/PROVIDERS.md` and `docs/SECURITY.md`.

## Production Deployment (Target)

Docker Compose with `modelnest-app`, `modelnest-db`, and `modelnest-nginx` where a dedicated reverse proxy is required. PostgreSQL stays on a private Docker network with no public port. Production deployment is Phase 07 work — see `docs/DEPLOYMENT.md`. No deployment has been performed yet.

## Documentation Index

- [AGENTS.md](AGENTS.md) — persistent instructions for AI coding agents
- [docs/PRD.md](docs/PRD.md) — product requirements and scope
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — system architecture and data flow
- [docs/DATABASE.md](docs/DATABASE.md) — schema, relationships, indexes, and lifecycle
- [docs/API.md](docs/API.md) — API contracts and streaming events
- [docs/PLAN.md](docs/PLAN.md) — phase roadmap and gates
- [docs/TASKS.md](docs/TASKS.md) — authoritative task inventory
- [docs/PROGRESS.md](docs/PROGRESS.md) — current verified snapshot
- [docs/HANDOVER.md](docs/HANDOVER.md) — continuation contract
- [docs/DECISIONS.md](docs/DECISIONS.md) — architecture decision records
- [docs/TESTING.md](docs/TESTING.md) — test strategy and evidence
- [docs/SECURITY.md](docs/SECURITY.md) — threat model and controls
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — deployment, backup, restore, rollback
- [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) — known issues
- [docs/SESSION_LOG.md](docs/SESSION_LOG.md) — append-only development history
- [docs/PROVIDERS.md](docs/PROVIDERS.md) — provider verification and limits
- [docs/UI_UX.md](docs/UI_UX.md) — design system and interaction rules
- [CHANGELOG.md](CHANGELOG.md) — human-readable version history

## Security and Privacy

- Server-side authentication and authorization for every protected resource.
- Conversation ownership checks in all queries and mutations.
- Safe Markdown rendering with no raw HTML.
- Fixed server-side provider endpoints to reduce SSRF risk.
- Secrets only in server environment variables.
- No public database port.
- HTTPS required in production.

Selected conversation context is sent to external AI providers when external providers are enabled. The database and application remain self-hosted, but inference is not local.

## License

No license has been selected. Do not assume permission to redistribute until the owner adds a license.
