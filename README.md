# ModelNest

**All your AI models. One workspace.**

ModelNest is a self-hosted, single-user, multi-model AI chat application. It provides a clean ChatGPT-style workspace backed by your own PostgreSQL database while using authorized external cloud AI APIs for inference.

> Current status: **Phase 01 — Project Foundation (in progress)**. The Next.js foundation scaffold exists (app build, lint/typecheck, unit + E2E harnesses pass). Live PostgreSQL/Docker verification for `MN-P01-007`/`MN-P01-008` is blocked because Docker/PostgreSQL are not available in the current environment; see `docs/PROGRESS.md` and `docs/KNOWN_ISSUES.md`. Product features (auth, chat, providers) are not implemented yet.

## Why ModelNest

- One private workspace for multiple AI providers and models.
- Persistent conversations stored in your own PostgreSQL database.
- Manual model selection and policy-constrained automatic selection.
- Free-only budget protection with fail-closed eligibility checks.
- Streaming responses, cancellation, regeneration, editing, branching, search, and export.
- Lightweight deployment on a small Linux VPS without local inference.

ModelNest does **not** run local language models. When an external provider is enabled, the selected conversation context is transmitted to that provider. ModelNest is not an offline or fully private system.

## Technology Stack

- TypeScript (strict), Next.js App Router, React
- Tailwind CSS and shadcn/ui
- Vercel AI SDK
- PostgreSQL and Drizzle ORM
- Better Auth
- Zod
- React Markdown and Shiki
- pnpm
- Vitest and Playwright
- Docker Compose and Nginx

Exact versions will be selected, verified against official documentation, and pinned in Phase 01.

## Planned Repository Structure

```text
src/app/
src/components/
src/lib/ai/
src/lib/auth/
src/lib/db/
src/lib/security/
src/lib/validation/
src/types/
drizzle/
tests/unit/
tests/integration/
tests/e2e/
scripts/
nginx/
docs/
```

## Prerequisites

Target development environment:

- Node.js LTS with Corepack
- pnpm, activated through Corepack
- PostgreSQL 16+ for local non-Docker development
- Docker Engine and Docker Compose for containerized development and deployment
- A Linux VPS with 2–4 GB RAM for production planning, subject to Phase 07 verification

Current local environment gaps at Phase 00:

- pnpm is not activated.
- Docker and Docker Compose are not installed.
- `psql` is not installed.
- The repository is not yet a Git repository.

These gaps do not block Phase 00 documentation but must be resolved before the relevant Phase 01 verification gates.

## Environment Configuration

1. Copy `.env.example` to `.env`.
2. Replace every placeholder with a locally generated secret or correct value.
3. Never commit `.env`.
4. Provider credentials stay server-side.
5. Generate a strong `BETTER_AUTH_SECRET`; do not reuse example values.

See `.env.example` for the complete current variable list. Deployment-specific guidance is in `docs/DEPLOYMENT.md`.

## Development

Not available yet. Phase 01 will add the Next.js application, package scripts, database configuration, and Docker development setup.

Planned commands, once implemented:

```bash
corepack enable
corepack prepare pnpm@<pinned-version> --activate
pnpm install
pnpm db:migrate
pnpm dev
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build
docker compose config
```

Do not treat these as verified commands until Phase 01 records actual results.

## Initial Administrator

ModelNest is private and single-user. Public registration is disabled. An administrator account will be provisioned through a dedicated server-side script in Phase 02. The script will be idempotent, refuse unsafe production behavior, and accept secrets without writing them to logs.

## Free-Only Policy

ModelNest defaults to free-only mode:

- Unknown pricing means ineligible.
- Models require verified zero-cost pricing metadata.
- Pricing verification becomes stale after 30 days by default.
- Automatic routing never selects paid or unknown-cost models.
- Provider-side quotas and billing remain authoritative.
- Application-side filtering cannot guarantee zero charges if a provider changes its terms or billing behavior.

See `docs/PROVIDERS.md` and `docs/SECURITY.md`.

## Production Deployment

Target deployment uses Docker Compose with:

- `modelnest-app`
- `modelnest-db`
- `modelnest-nginx`, where a dedicated reverse proxy is required

PostgreSQL must remain on a private Docker network and must not expose a public port. Production deployment is not implemented or performed during Phase 00. See `docs/DEPLOYMENT.md`.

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

## Troubleshooting

The application is not implemented yet, so runtime troubleshooting is not available. Known environment and planning issues are recorded in `docs/KNOWN_ISSUES.md`.

## License

No license has been selected. Do not assume permission to redistribute until the owner adds a license.
